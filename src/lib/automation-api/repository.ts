import type { Pool, PoolClient } from "pg";

import type { AutomationApiKeyMetadata } from "./contracts";

const operationRetentionMs = 24 * 60 * 60 * 1_000;
const rateWindowMs = 60 * 60 * 1_000;

export type AutomationKeyMutationResult =
  "accepted" | "replayed" | "conflict" | "quota_exceeded" | "not_found";

export type AutomationRunReservation =
  | { status: "accepted" | "replayed" }
  | { status: "unauthenticated" | "conflict" }
  | { status: "rate_limited"; retryAfterSeconds: number };

interface StoredAutomationApiKey extends AutomationApiKeyMetadata {
  accountId: string;
  keyHash: string;
  revokedAt: number | null;
}

export interface AutomationApiRepository {
  createKey(input: {
    accountId: string;
    requestId: string;
    requestHashes: readonly string[];
    keyId: string;
    keyHashes: readonly string[];
    name: string;
    displayPrefix: string;
    now: number;
    expiresAt: number;
    maximumKeys: number;
  }): Promise<AutomationKeyMutationResult>;
  listKeys(accountId: string, now: number): Promise<AutomationApiKeyMetadata[]>;
  revokeKey(input: {
    accountId: string;
    keyId: string;
    requestId: string;
    requestHashes: readonly string[];
    now: number;
  }): Promise<AutomationKeyMutationResult>;
  authenticateKey(input: {
    keyId: string;
    keyHashes: readonly string[];
    now: number;
  }): Promise<{ accountId: string; keyHash: string } | null>;
  reserveRun(input: {
    accountId: string;
    keyId: string;
    keyHash: string;
    replacementKeyHash: string | null;
    requestId: string;
    requestHashes: readonly string[];
    now: number;
    maximumKeyRunsPerHour: number;
    maximumAccountRunsPerHour: number;
  }): Promise<AutomationRunReservation>;
}

function metadata(key: StoredAutomationApiKey): AutomationApiKeyMetadata {
  return {
    id: key.id,
    name: key.name,
    displayPrefix: key.displayPrefix,
    createdAt: key.createdAt,
    expiresAt: key.expiresAt,
    lastUsedAt: key.lastUsedAt,
  };
}

export class MemoryAutomationApiRepository implements AutomationApiRepository {
  readonly keys = new Map<string, StoredAutomationApiKey>();
  readonly keyOperations = new Map<
    string,
    {
      accountId: string;
      keyId: string;
      kind: "create" | "revoke";
      requestHash: string;
      createdAt: number;
    }
  >();
  readonly runOperations = new Map<
    string,
    { keyId: string; requestHash: string; createdAt: number }
  >();
  readonly runEvents: Array<{
    keyId: string;
    accountId: string;
    occurredAt: number;
  }> = [];

  async createKey(input: {
    accountId: string;
    requestId: string;
    requestHashes: readonly string[];
    keyId: string;
    keyHashes: readonly string[];
    name: string;
    displayPrefix: string;
    now: number;
    expiresAt: number;
    maximumKeys: number;
  }): Promise<AutomationKeyMutationResult> {
    const operation = this.keyOperations.get(input.requestId);
    if (operation) {
      return operation.accountId === input.accountId &&
        operation.keyId === input.keyId &&
        operation.kind === "create" &&
        input.requestHashes.includes(operation.requestHash)
        ? "replayed"
        : "conflict";
    }
    const existing = this.keys.get(input.keyId);
    if (existing) {
      return existing.accountId === input.accountId &&
        input.keyHashes.includes(existing.keyHash) &&
        existing.name === input.name
        ? "replayed"
        : "conflict";
    }
    const activeCount = [...this.keys.values()].filter(
      (key) =>
        key.accountId === input.accountId &&
        key.revokedAt === null &&
        key.expiresAt > input.now,
    ).length;
    if (activeCount >= input.maximumKeys) return "quota_exceeded";
    this.keys.set(input.keyId, {
      id: input.keyId,
      accountId: input.accountId,
      keyHash: input.keyHashes[0]!,
      name: input.name,
      displayPrefix: input.displayPrefix,
      createdAt: input.now,
      expiresAt: input.expiresAt,
      lastUsedAt: null,
      revokedAt: null,
    });
    this.keyOperations.set(input.requestId, {
      accountId: input.accountId,
      keyId: input.keyId,
      kind: "create",
      requestHash: input.requestHashes[0]!,
      createdAt: input.now,
    });
    return "accepted";
  }

  async listKeys(accountId: string, now: number) {
    return [...this.keys.values()]
      .filter(
        (key) =>
          key.accountId === accountId &&
          key.revokedAt === null &&
          key.expiresAt > now,
      )
      .sort((left, right) => right.createdAt - left.createdAt)
      .map(metadata);
  }

  async revokeKey(input: {
    accountId: string;
    keyId: string;
    requestId: string;
    requestHashes: readonly string[];
    now: number;
  }): Promise<AutomationKeyMutationResult> {
    const operation = this.keyOperations.get(input.requestId);
    if (operation) {
      return operation.accountId === input.accountId &&
        operation.keyId === input.keyId &&
        operation.kind === "revoke" &&
        input.requestHashes.includes(operation.requestHash)
        ? "replayed"
        : "conflict";
    }
    const key = this.keys.get(input.keyId);
    if (!key || key.accountId !== input.accountId) return "not_found";
    if (key.revokedAt !== null) return "replayed";
    key.revokedAt = input.now;
    this.keyOperations.set(input.requestId, {
      accountId: input.accountId,
      keyId: input.keyId,
      kind: "revoke",
      requestHash: input.requestHashes[0]!,
      createdAt: input.now,
    });
    return "accepted";
  }

  async authenticateKey(input: {
    keyId: string;
    keyHashes: readonly string[];
    now: number;
  }) {
    const key = this.keys.get(input.keyId);
    return key &&
      input.keyHashes.includes(key.keyHash) &&
      key.revokedAt === null &&
      key.expiresAt > input.now
      ? { accountId: key.accountId, keyHash: key.keyHash }
      : null;
  }

  async reserveRun(input: {
    accountId: string;
    keyId: string;
    keyHash: string;
    replacementKeyHash: string | null;
    requestId: string;
    requestHashes: readonly string[];
    now: number;
    maximumKeyRunsPerHour: number;
    maximumAccountRunsPerHour: number;
  }): Promise<AutomationRunReservation> {
    const key = this.keys.get(input.keyId);
    if (
      !key ||
      key.accountId !== input.accountId ||
      key.keyHash !== input.keyHash ||
      key.revokedAt !== null ||
      key.expiresAt <= input.now
    ) {
      return { status: "unauthenticated" };
    }
    const existing = this.runOperations.get(input.requestId);
    if (existing) {
      const replayed =
        existing.keyId === input.keyId &&
        input.requestHashes.includes(existing.requestHash);
      if (replayed && input.replacementKeyHash) {
        key.keyHash = input.replacementKeyHash;
      }
      return replayed ? { status: "replayed" } : { status: "conflict" };
    }
    const cutoff = input.now - rateWindowMs;
    const recent = this.runEvents.filter((event) => event.occurredAt > cutoff);
    this.runEvents.splice(0, this.runEvents.length, ...recent);
    const keyEvents = recent.filter((event) => event.keyId === input.keyId);
    const accountEvents = recent.filter(
      (event) => event.accountId === input.accountId,
    );
    if (
      keyEvents.length >= input.maximumKeyRunsPerHour ||
      accountEvents.length >= input.maximumAccountRunsPerHour
    ) {
      const releaseTimes: number[] = [];
      if (keyEvents.length >= input.maximumKeyRunsPerHour) {
        releaseTimes.push(
          Math.min(...keyEvents.map((event) => event.occurredAt)) +
            rateWindowMs,
        );
      }
      if (accountEvents.length >= input.maximumAccountRunsPerHour) {
        releaseTimes.push(
          Math.min(...accountEvents.map((event) => event.occurredAt)) +
            rateWindowMs,
        );
      }
      const releaseAt = Math.max(...releaseTimes);
      return {
        status: "rate_limited",
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((releaseAt - input.now) / 1_000),
        ),
      };
    }
    this.runOperations.set(input.requestId, {
      keyId: input.keyId,
      requestHash: input.requestHashes[0]!,
      createdAt: input.now,
    });
    this.runEvents.push({
      keyId: input.keyId,
      accountId: input.accountId,
      occurredAt: input.now,
    });
    key.lastUsedAt = input.now;
    if (input.replacementKeyHash) key.keyHash = input.replacementKeyHash;
    return { status: "accepted" };
  }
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

function rowMetadata(row: Record<string, unknown>): AutomationApiKeyMetadata {
  return {
    id: String(row.id),
    name: String(row.name),
    displayPrefix: String(row.display_prefix),
    createdAt: new Date(row.created_at as string | Date).getTime(),
    expiresAt: new Date(row.expires_at as string | Date).getTime(),
    lastUsedAt: row.last_used_at
      ? new Date(row.last_used_at as string | Date).getTime()
      : null,
  };
}

export function createPostgresAutomationApiRepository(
  pool: Pool,
): AutomationApiRepository {
  return {
    async createKey(input) {
      return transaction(pool, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [input.accountId],
        );
        await client.query(
          "DELETE FROM automation_key_operation WHERE created_at <= $1",
          [new Date(input.now - operationRetentionMs)],
        );
        const operation = await client.query(
          `SELECT account_id, key_id, kind, request_hash
             FROM automation_key_operation
            WHERE request_id = $1`,
          [input.requestId],
        );
        if (operation.rowCount) {
          const row = operation.rows[0];
          return row.account_id === input.accountId &&
            row.key_id === input.keyId &&
            row.kind === "create" &&
            input.requestHashes.includes(row.request_hash)
            ? "replayed"
            : "conflict";
        }
        const existing = await client.query(
          `SELECT account_id, key_hash, name
             FROM automation_api_key
            WHERE id = $1`,
          [input.keyId],
        );
        if (existing.rowCount) {
          const row = existing.rows[0];
          return row.account_id === input.accountId &&
            input.keyHashes.includes(row.key_hash) &&
            row.name === input.name
            ? "replayed"
            : "conflict";
        }
        const active = await client.query(
          `SELECT count(*)::integer AS count
             FROM automation_api_key
            WHERE account_id = $1
              AND revoked_at IS NULL
              AND expires_at > $2`,
          [input.accountId, new Date(input.now)],
        );
        if (Number(active.rows[0]?.count ?? 0) >= input.maximumKeys) {
          return "quota_exceeded";
        }
        await client.query(
          `INSERT INTO automation_api_key (
             id, account_id, name, key_hash, display_prefix,
             created_at, expires_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            input.keyId,
            input.accountId,
            input.name,
            input.keyHashes[0],
            input.displayPrefix,
            new Date(input.now),
            new Date(input.expiresAt),
          ],
        );
        await client.query(
          `INSERT INTO automation_key_operation (
             request_id, account_id, key_id, kind, request_hash, created_at
           ) VALUES ($1, $2, $3, 'create', $4, $5)`,
          [
            input.requestId,
            input.accountId,
            input.keyId,
            input.requestHashes[0],
            new Date(input.now),
          ],
        );
        return "accepted";
      });
    },

    async listKeys(accountId, now) {
      const result = await pool.query(
        `SELECT id, name, display_prefix, created_at, expires_at, last_used_at
           FROM automation_api_key
          WHERE account_id = $1
            AND revoked_at IS NULL
            AND expires_at > $2
          ORDER BY created_at DESC, id`,
        [accountId, new Date(now)],
      );
      return result.rows.map(rowMetadata);
    },

    async revokeKey(input) {
      return transaction(pool, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [input.accountId],
        );
        await client.query(
          "DELETE FROM automation_key_operation WHERE created_at <= $1",
          [new Date(input.now - operationRetentionMs)],
        );
        const operation = await client.query(
          `SELECT account_id, key_id, kind, request_hash
             FROM automation_key_operation
            WHERE request_id = $1`,
          [input.requestId],
        );
        if (operation.rowCount) {
          const row = operation.rows[0];
          return row.account_id === input.accountId &&
            row.key_id === input.keyId &&
            row.kind === "revoke" &&
            input.requestHashes.includes(row.request_hash)
            ? "replayed"
            : "conflict";
        }
        const key = await client.query(
          `SELECT revoked_at
             FROM automation_api_key
            WHERE id = $1 AND account_id = $2
            FOR UPDATE`,
          [input.keyId, input.accountId],
        );
        if (!key.rowCount) return "not_found";
        if (key.rows[0].revoked_at) return "replayed";
        await client.query(
          `UPDATE automation_api_key
              SET revoked_at = $3
            WHERE id = $1 AND account_id = $2`,
          [input.keyId, input.accountId, new Date(input.now)],
        );
        await client.query(
          `INSERT INTO automation_key_operation (
             request_id, account_id, key_id, kind, request_hash, created_at
           ) VALUES ($1, $2, $3, 'revoke', $4, $5)`,
          [
            input.requestId,
            input.accountId,
            input.keyId,
            input.requestHashes[0],
            new Date(input.now),
          ],
        );
        return "accepted";
      });
    },

    async authenticateKey(input) {
      const result = await pool.query(
        `SELECT account_id, key_hash
           FROM automation_api_key
          WHERE id = $1
            AND key_hash = ANY($2::text[])
            AND revoked_at IS NULL
            AND expires_at > $3`,
        [input.keyId, input.keyHashes, new Date(input.now)],
      );
      return result.rowCount
        ? {
            accountId: String(result.rows[0].account_id),
            keyHash: String(result.rows[0].key_hash),
          }
        : null;
    },

    async reserveRun(input) {
      return transaction(pool, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [input.accountId],
        );
        const key = await client.query(
          `SELECT account_id
             FROM automation_api_key
            WHERE id = $1
              AND account_id = $2
              AND key_hash = $3
              AND revoked_at IS NULL
              AND expires_at > $4
            FOR UPDATE`,
          [input.keyId, input.accountId, input.keyHash, new Date(input.now)],
        );
        if (!key.rowCount) return { status: "unauthenticated" };
        await client.query(
          "DELETE FROM automation_run_operation WHERE created_at <= $1",
          [new Date(input.now - operationRetentionMs)],
        );
        await client.query(
          "DELETE FROM automation_run_event WHERE occurred_at <= $1",
          [new Date(input.now - operationRetentionMs)],
        );
        const existing = await client.query(
          `SELECT api_key_id, request_hash
             FROM automation_run_operation
            WHERE request_id = $1`,
          [input.requestId],
        );
        if (existing.rowCount) {
          const row = existing.rows[0];
          const replayed =
            row.api_key_id === input.keyId &&
            input.requestHashes.includes(row.request_hash);
          if (replayed && input.replacementKeyHash) {
            await client.query(
              "UPDATE automation_api_key SET key_hash = $2 WHERE id = $1",
              [input.keyId, input.replacementKeyHash],
            );
          }
          return replayed ? { status: "replayed" } : { status: "conflict" };
        }
        const cutoff = new Date(input.now - rateWindowMs);
        const usage = await client.query(
          `SELECT
             count(*) FILTER (WHERE api_key_id = $1)::integer AS key_count,
             count(*) FILTER (WHERE account_id = $2)::integer AS account_count,
             min(occurred_at) FILTER (WHERE api_key_id = $1) AS key_oldest,
             min(occurred_at) FILTER (WHERE account_id = $2) AS account_oldest
           FROM automation_run_event
          WHERE occurred_at > $3`,
          [input.keyId, input.accountId, cutoff],
        );
        const keyCount = Number(usage.rows[0]?.key_count ?? 0);
        const accountCount = Number(usage.rows[0]?.account_count ?? 0);
        if (
          keyCount >= input.maximumKeyRunsPerHour ||
          accountCount >= input.maximumAccountRunsPerHour
        ) {
          const releaseTimes: number[] = [];
          if (keyCount >= input.maximumKeyRunsPerHour) {
            releaseTimes.push(
              new Date(usage.rows[0].key_oldest).getTime() + rateWindowMs,
            );
          }
          if (accountCount >= input.maximumAccountRunsPerHour) {
            releaseTimes.push(
              new Date(usage.rows[0].account_oldest).getTime() + rateWindowMs,
            );
          }
          const releaseAt = Math.max(...releaseTimes);
          return {
            status: "rate_limited",
            retryAfterSeconds: Math.max(
              1,
              Math.ceil((releaseAt - input.now) / 1_000),
            ),
          };
        }
        await client.query(
          `INSERT INTO automation_run_operation (
             request_id, api_key_id, request_hash, created_at
           ) VALUES ($1, $2, $3, $4)`,
          [
            input.requestId,
            input.keyId,
            input.requestHashes[0],
            new Date(input.now),
          ],
        );
        await client.query(
          `INSERT INTO automation_run_event (
             api_key_id, account_id, occurred_at
           ) VALUES ($1, $2, $3)`,
          [input.keyId, input.accountId, new Date(input.now)],
        );
        await client.query(
          `UPDATE automation_api_key
              SET last_used_at = $2,
                  key_hash = COALESCE($3, key_hash)
            WHERE id = $1`,
          [input.keyId, new Date(input.now), input.replacementKeyHash],
        );
        return { status: "accepted" };
      });
    },
  };
}
