import type { Pool, PoolClient } from "pg";

import {
  isWorkflowSyncItem,
  proContractSchemaVersion,
  workflowSyncTombstoneRetentionDays,
  type WorkflowSyncItem,
} from "@/lib/pro/contracts";
import type {
  StoredWorkflowSyncRecord,
  WorkflowSyncListPage,
  WorkflowSyncRepository,
  WorkflowSyncWriteInput,
  WorkflowSyncWriteResult,
} from "./types";

const hourMs = 60 * 60 * 1_000;
const operationRetentionMs = 24 * hourMs;
const tombstoneRetentionMs = workflowSyncTombstoneRetentionDays * 24 * hourMs;

interface MemoryRecord extends StoredWorkflowSyncRecord {
  ciphertextBytes: number;
  serverDeletedAt: number | null;
  revision: number;
}

interface MemoryOperation {
  accountId: string;
  resourceId: string;
  operation: string;
  requestHash: string;
  httpStatus: 201 | 204;
  etag: string;
  createdAt: number;
}

function etagForRevision(revision: number) {
  return `"revision:${revision}"`;
}

function activeRecord(item: WorkflowSyncItem) {
  return item.kind === "encrypted-workflow";
}

export class MemoryWorkflowSyncRepository implements WorkflowSyncRepository {
  readonly keyVersions = new Map<string, number>();
  private sequence = 0;
  private readonly records = new Map<string, Map<string, MemoryRecord>>();
  private readonly operations = new Map<string, MemoryOperation>();
  private readonly writeEvents = new Map<string, number[]>();

  private accountRecords(accountId: string) {
    let records = this.records.get(accountId);
    if (!records) {
      records = new Map();
      this.records.set(accountId, records);
    }
    return records;
  }

  private cleanup(accountId: string, now: number) {
    const records = this.accountRecords(accountId);
    for (const [resourceId, record] of records) {
      if (
        record.serverDeletedAt !== null &&
        record.serverDeletedAt <= now - tombstoneRetentionMs
      ) {
        records.delete(resourceId);
      }
    }
    for (const [requestId, operation] of this.operations) {
      if (operation.createdAt <= now - operationRetentionMs) {
        this.operations.delete(requestId);
      }
    }
    this.writeEvents.set(
      accountId,
      (this.writeEvents.get(accountId) ?? []).filter(
        (createdAt) => createdAt > now - hourMs,
      ),
    );
  }

  async listRecords(input: {
    accountId: string;
    afterSequence: number;
    limit: number;
    now: number;
  }): Promise<WorkflowSyncListPage> {
    this.cleanup(input.accountId, input.now);
    const values = [...this.accountRecords(input.accountId).values()].sort(
      (left, right) => left.sequence - right.sequence,
    );
    const records = values
      .filter((record) => record.sequence > input.afterSequence)
      .slice(0, input.limit)
      .map(
        ({
          ciphertextBytes: _bytes,
          serverDeletedAt: _deleted,
          revision: _revision,
          ...record
        }) => ({
          ...record,
        }),
      );
    return {
      records,
      highWatermark: values.at(-1)?.sequence ?? input.afterSequence,
    };
  }

  async writeRecord(
    input: WorkflowSyncWriteInput,
  ): Promise<WorkflowSyncWriteResult> {
    this.cleanup(input.accountId, input.now);
    if (
      (this.keyVersions.get(input.accountId) ?? 1) !== input.clientKeyVersion
    ) {
      return { status: "invalid_key_version" };
    }
    const operationKey = `${input.accountId}:${input.idempotencyKey}`;
    const replay = this.operations.get(operationKey);
    if (replay) {
      return replay.accountId === input.accountId &&
        replay.resourceId === input.resourceId &&
        replay.operation === input.operation &&
        replay.requestHash === input.requestHash
        ? {
            status: "replayed",
            httpStatus: replay.httpStatus,
            etag: replay.etag,
          }
        : { status: "invalid_idempotency" };
    }

    const records = this.accountRecords(input.accountId);
    const existing = records.get(input.resourceId) ?? null;
    if (
      (input.precondition.kind === "create" && existing) ||
      (input.precondition.kind === "match" &&
        (!existing || existing.etag !== input.precondition.etag))
    ) {
      return { status: "conflict", currentEtag: existing?.etag ?? null };
    }

    if (activeRecord(input.item)) {
      const inputExempt = input.resourceId === input.quotaExemptResourceId;
      const active = [...records.values()].filter(
        (record) =>
          record.item.resourceId !== input.quotaExemptResourceId &&
          activeRecord(record.item),
      );
      const existingBytes =
        existing && !inputExempt && activeRecord(existing.item)
          ? existing.ciphertextBytes
          : 0;
      const activeCount =
        active.length +
        (inputExempt || (existing && activeRecord(existing.item)) ? 0 : 1);
      const activeBytes =
        active.reduce((total, record) => total + record.ciphertextBytes, 0) -
        existingBytes +
        (inputExempt ? 0 : input.ciphertextBytes);
      if (
        activeCount > input.maximumRecords ||
        activeBytes > input.maximumAccountBytes
      ) {
        return { status: "quota_exceeded" };
      }
    }

    const events = this.writeEvents.get(input.accountId) ?? [];
    if (events.length >= input.maximumWritesPerHour) {
      return {
        status: "rate_limited",
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((events[0]! + hourMs - input.now) / 1_000),
        ),
      };
    }

    const revision = (existing?.revision ?? 0) + 1;
    const etag = etagForRevision(revision);
    const httpStatus = existing ? 204 : 201;
    this.sequence += 1;
    records.set(input.resourceId, {
      schemaVersion: proContractSchemaVersion,
      etag,
      item: input.item,
      sequence: this.sequence,
      ciphertextBytes: input.ciphertextBytes,
      serverDeletedAt:
        input.item.kind === "workflow-tombstone" ? input.now : null,
      revision,
    });
    events.push(input.now);
    this.writeEvents.set(input.accountId, events);
    this.operations.set(operationKey, {
      accountId: input.accountId,
      resourceId: input.resourceId,
      operation: input.operation,
      requestHash: input.requestHash,
      httpStatus,
      etag,
      createdAt: input.now,
    });
    return { status: existing ? "updated" : "created", httpStatus, etag };
  }
}

function timestamp(value: unknown) {
  if (value instanceof Date) return value.getTime();
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

function rowToStoredRecord(row: Record<string, unknown>) {
  const common = {
    schemaVersion: proContractSchemaVersion,
    resourceId: String(row.resource_id ?? ""),
    ownerId: String(row.account_id ?? ""),
    deviceId: String(row.device_id ?? ""),
  } as const;
  const item: WorkflowSyncItem =
    row.kind === "encrypted-workflow"
      ? {
          ...common,
          kind: "encrypted-workflow",
          keyVersion: Number(row.key_version),
          contentVersion: Number(row.content_version) as 1,
          algorithm: String(row.algorithm) as "A256GCM",
          iv: String(row.iv ?? ""),
          ciphertext: String(row.ciphertext ?? ""),
          updatedAt: timestamp(row.client_updated_at) ?? -1,
        }
      : {
          ...common,
          kind: "workflow-tombstone",
          deletedAt: timestamp(row.client_deleted_at) ?? -1,
        };
  const sequence = Number(row.sequence);
  const revision = Number(row.revision);
  const record = {
    schemaVersion: proContractSchemaVersion,
    etag: etagForRevision(revision),
    item,
    sequence,
  };
  return isWorkflowSyncItem(item) &&
    Number.isSafeInteger(sequence) &&
    sequence >= 1 &&
    Number.isSafeInteger(revision) &&
    revision >= 1
    ? record
    : null;
}

async function transaction<T>(
  pool: Pool,
  run: (client: PoolClient) => Promise<T>,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function createPostgresWorkflowSyncRepository(
  pool: Pool,
): WorkflowSyncRepository {
  return {
    async listRecords(input) {
      return transaction(pool, async (client) => {
        await client.query(
          `DELETE FROM workflow_sync_record
            WHERE account_id = $1
              AND kind = 'workflow-tombstone'
              AND server_deleted_at <= $2`,
          [input.accountId, new Date(input.now - tombstoneRetentionMs)],
        );
        const result = await client.query(
          `SELECT account_id, resource_id, kind, key_version,
                  content_version, algorithm, iv, ciphertext,
                  client_updated_at, client_deleted_at, device_id,
                  revision, sequence
             FROM workflow_sync_record
            WHERE account_id = $1 AND sequence > $2
            ORDER BY sequence ASC
            LIMIT $3`,
          [input.accountId, input.afterSequence, input.limit],
        );
        const records = result.rows.map(rowToStoredRecord);
        if (records.some((record) => record === null)) {
          throw new Error("INVALID_SYNC_RECORD");
        }
        const highWatermark = await client.query(
          `SELECT COALESCE(max(sequence), $2::bigint)::text AS sequence
             FROM workflow_sync_record
            WHERE account_id = $1`,
          [input.accountId, input.afterSequence],
        );
        const sequence = Number(highWatermark.rows[0]?.sequence);
        if (!Number.isSafeInteger(sequence) || sequence < 0) {
          throw new Error("INVALID_SYNC_SEQUENCE");
        }
        return {
          records: records as StoredWorkflowSyncRecord[],
          highWatermark: sequence,
        };
      });
    },

    async writeRecord(input) {
      return transaction(pool, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [input.accountId],
        );
        const keyVersion = await client.query(
          `SELECT COALESCE(
             (SELECT key_version
                FROM account_sync_key_state
               WHERE account_id = $1),
             1
           )::integer AS key_version`,
          [input.accountId],
        );
        if (
          Number(keyVersion.rows[0]?.key_version) !== input.clientKeyVersion
        ) {
          return { status: "invalid_key_version" } as const;
        }
        await client.query(
          `DELETE FROM workflow_sync_operation WHERE created_at <= $1`,
          [new Date(input.now - operationRetentionMs)],
        );
        await client.query(
          `DELETE FROM workflow_sync_write_event
            WHERE account_id = $1 AND created_at <= $2`,
          [input.accountId, new Date(input.now - hourMs)],
        );
        await client.query(
          `DELETE FROM workflow_sync_record
            WHERE account_id = $1
              AND kind = 'workflow-tombstone'
              AND server_deleted_at <= $2`,
          [input.accountId, new Date(input.now - tombstoneRetentionMs)],
        );

        const replay = await client.query(
          `SELECT account_id, resource_id, operation, request_hash,
                  response_status, response_etag
             FROM workflow_sync_operation
            WHERE account_id = $1 AND request_id = $2`,
          [input.accountId, input.idempotencyKey],
        );
        if (replay.rowCount) {
          const row = replay.rows[0];
          if (
            row.resource_id !== input.resourceId ||
            row.operation !== input.operation ||
            row.request_hash !== input.requestHash ||
            ![201, 204].includes(Number(row.response_status))
          ) {
            return { status: "invalid_idempotency" } as const;
          }
          return {
            status: "replayed" as const,
            httpStatus: Number(row.response_status) as 201 | 204,
            etag: String(row.response_etag),
          };
        }

        const selected = await client.query(
          `SELECT kind, ciphertext_bytes, revision
             FROM workflow_sync_record
            WHERE account_id = $1 AND resource_id = $2
            FOR UPDATE`,
          [input.accountId, input.resourceId],
        );
        const existing = selected.rows[0] ?? null;
        const currentEtag = existing
          ? etagForRevision(Number(existing.revision))
          : null;
        if (
          (input.precondition.kind === "create" && existing) ||
          (input.precondition.kind === "match" &&
            currentEtag !== input.precondition.etag)
        ) {
          return { status: "conflict", currentEtag } as const;
        }

        if (input.item.kind === "encrypted-workflow") {
          const usage = await client.query(
            `SELECT count(*)::integer AS records,
                    COALESCE(sum(ciphertext_bytes), 0)::bigint::text AS bytes
               FROM workflow_sync_record
              WHERE account_id = $1
                AND resource_id <> $2
                AND kind = 'encrypted-workflow'`,
            [input.accountId, input.quotaExemptResourceId],
          );
          const inputExempt = input.resourceId === input.quotaExemptResourceId;
          const existingActive =
            !inputExempt && existing?.kind === "encrypted-workflow";
          const records =
            Number(usage.rows[0].records) +
            (inputExempt || existingActive ? 0 : 1);
          const bytes =
            Number(usage.rows[0].bytes) -
            (existingActive ? Number(existing.ciphertext_bytes) : 0) +
            (inputExempt ? 0 : input.ciphertextBytes);
          if (
            records > input.maximumRecords ||
            bytes > input.maximumAccountBytes
          ) {
            return { status: "quota_exceeded" } as const;
          }
        }

        const recent = await client.query(
          `SELECT count(*)::integer AS count, min(created_at) AS oldest
             FROM workflow_sync_write_event
            WHERE account_id = $1 AND created_at > $2`,
          [input.accountId, new Date(input.now - hourMs)],
        );
        if (Number(recent.rows[0].count) >= input.maximumWritesPerHour) {
          const oldest = timestamp(recent.rows[0].oldest) ?? input.now;
          return {
            status: "rate_limited" as const,
            retryAfterSeconds: Math.max(
              1,
              Math.ceil((oldest + hourMs - input.now) / 1_000),
            ),
          };
        }

        const revision = Number(existing?.revision ?? 0) + 1;
        const etag = etagForRevision(revision);
        const httpStatus = existing ? 204 : 201;
        const envelope =
          input.item.kind === "encrypted-workflow" ? input.item : null;
        const tombstone =
          input.item.kind === "workflow-tombstone" ? input.item : null;
        await client.query(
          `INSERT INTO workflow_sync_record (
             account_id, resource_id, kind, key_version, content_version,
             algorithm, iv, ciphertext, ciphertext_bytes,
             client_updated_at, client_deleted_at, device_id,
             revision, sequence, server_deleted_at, created_at,
             server_updated_at
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8, $9,
             $10, $11, $12, $13, nextval('workflow_sync_sequence'),
             $14, $15, $15
           )
           ON CONFLICT (account_id, resource_id) DO UPDATE SET
             kind = EXCLUDED.kind,
             key_version = EXCLUDED.key_version,
             content_version = EXCLUDED.content_version,
             algorithm = EXCLUDED.algorithm,
             iv = EXCLUDED.iv,
             ciphertext = EXCLUDED.ciphertext,
             ciphertext_bytes = EXCLUDED.ciphertext_bytes,
             client_updated_at = EXCLUDED.client_updated_at,
             client_deleted_at = EXCLUDED.client_deleted_at,
             device_id = EXCLUDED.device_id,
             revision = EXCLUDED.revision,
             sequence = EXCLUDED.sequence,
             server_deleted_at = EXCLUDED.server_deleted_at,
             server_updated_at = EXCLUDED.server_updated_at`,
          [
            input.accountId,
            input.resourceId,
            input.item.kind,
            envelope?.keyVersion ?? null,
            envelope?.contentVersion ?? null,
            envelope?.algorithm ?? null,
            envelope?.iv ?? null,
            envelope?.ciphertext ?? null,
            input.ciphertextBytes,
            envelope?.updatedAt ?? null,
            tombstone?.deletedAt ?? null,
            input.item.deviceId,
            revision,
            tombstone ? new Date(input.now) : null,
            new Date(input.now),
          ],
        );
        await client.query(
          `INSERT INTO workflow_sync_write_event (account_id, created_at)
           VALUES ($1, $2)`,
          [input.accountId, new Date(input.now)],
        );
        await client.query(
          `INSERT INTO workflow_sync_operation (
             request_id, account_id, resource_id, operation, request_hash,
             response_status, response_etag, created_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            input.idempotencyKey,
            input.accountId,
            input.resourceId,
            input.operation,
            input.requestHash,
            httpStatus,
            etag,
            new Date(input.now),
          ],
        );
        return {
          status: existing ? ("updated" as const) : ("created" as const),
          httpStatus,
          etag,
        };
      });
    },
  };
}
