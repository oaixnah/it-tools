import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";

import {
  createPostgresWorkflowSyncRepository,
  MemoryWorkflowSyncRepository,
} from "./repository";
import type { WorkflowSyncWriteInput } from "./types";
import {
  syncTestAccountId,
  syncTestEnvelope,
  syncTestRequestId,
} from "./test-fixtures";

function write(
  repository: MemoryWorkflowSyncRepository,
  overrides: Partial<WorkflowSyncWriteInput> = {},
) {
  const item = overrides.item ?? syncTestEnvelope();
  return repository.writeRecord({
    accountId: syncTestAccountId,
    clientKeyVersion: 1,
    resourceId: item.resourceId,
    operation: "put",
    item,
    precondition: { kind: "create" },
    idempotencyKey: syncTestRequestId(100),
    requestHash: "a".repeat(64),
    ciphertextBytes: 16,
    maximumRecords: 50,
    maximumAccountBytes: 2 * 1_024 * 1_024,
    maximumWritesPerHour: 120,
    quotaExemptResourceId: "00000000-0000-4000-8000-000000000099",
    now: 10_000,
    ...overrides,
  });
}

describe("memory workflow sync repository", () => {
  it("serializes concurrent creates and does not use last-write-wins", async () => {
    const repository = new MemoryWorkflowSyncRepository();
    const results = await Promise.all([
      write(repository),
      write(repository, {
        idempotencyKey: syncTestRequestId(101),
        requestHash: "b".repeat(64),
      }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([
      "conflict",
      "created",
    ]);
  });

  it("fails closed when an idempotency key is reused for different content", async () => {
    const repository = new MemoryWorkflowSyncRepository();
    await write(repository);
    await expect(
      write(repository, {
        item: syncTestEnvelope({ updatedAt: 2_000 }),
        requestHash: "b".repeat(64),
      }),
    ).resolves.toEqual({ status: "invalid_idempotency" });
  });

  it("rejects an old key epoch at the repository write boundary", async () => {
    const repository = new MemoryWorkflowSyncRepository();
    repository.keyVersions.set(syncTestAccountId, 2);
    await expect(write(repository)).resolves.toEqual({
      status: "invalid_key_version",
    });
  });

  it("enforces active record, byte, and rolling write quotas", async () => {
    const recordLimited = new MemoryWorkflowSyncRepository();
    await write(recordLimited, { maximumRecords: 1 });
    await expect(
      write(recordLimited, {
        resourceId: "00000000-0000-4000-8000-000000000004",
        item: syncTestEnvelope({
          resourceId: "00000000-0000-4000-8000-000000000004",
        }),
        idempotencyKey: syncTestRequestId(102),
        requestHash: "c".repeat(64),
        maximumRecords: 1,
      }),
    ).resolves.toEqual({ status: "quota_exceeded" });

    const byteLimited = new MemoryWorkflowSyncRepository();
    await expect(
      write(byteLimited, { ciphertextBytes: 17, maximumAccountBytes: 16 }),
    ).resolves.toEqual({ status: "quota_exceeded" });

    const rateLimited = new MemoryWorkflowSyncRepository();
    await write(rateLimited, { maximumWritesPerHour: 1 });
    await expect(
      write(rateLimited, {
        precondition: { kind: "match", etag: '"revision:1"' },
        idempotencyKey: syncTestRequestId(103),
        requestHash: "d".repeat(64),
        maximumWritesPerHour: 1,
      }),
    ).resolves.toMatchObject({
      status: "rate_limited",
      retryAfterSeconds: 3600,
    });
  });

  it("reserves the key-check resource outside the advertised workflow quota", async () => {
    const repository = new MemoryWorkflowSyncRepository();
    const verificationId = "00000000-0000-4000-8000-000000000099";
    await expect(
      write(repository, {
        resourceId: verificationId,
        item: syncTestEnvelope({ resourceId: verificationId }),
        quotaExemptResourceId: verificationId,
        maximumRecords: 1,
      }),
    ).resolves.toMatchObject({ status: "created" });
    await expect(
      write(repository, {
        idempotencyKey: syncTestRequestId(104),
        requestHash: "e".repeat(64),
        quotaExemptResourceId: verificationId,
        maximumRecords: 1,
      }),
    ).resolves.toMatchObject({ status: "created" });
  });
});

function postgresPool(
  handler: (sql: string, values: unknown[] | undefined) => unknown,
) {
  const query = vi.fn(async (sql: string, values?: unknown[]) => {
    if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) {
      return { rowCount: null, rows: [] };
    }
    return handler(sql, values) as never;
  });
  const client = { query, release: vi.fn() };
  return {
    pool: { connect: vi.fn(async () => client) } as unknown as Pool,
    query,
  };
}

describe("PostgreSQL workflow sync repository", () => {
  it("checks the key epoch after taking the account transaction lock", async () => {
    const { pool, query } = postgresPool((sql) => {
      if (sql.includes("pg_advisory_xact_lock")) {
        return { rowCount: 1, rows: [{}] };
      }
      if (sql.includes("FROM account_sync_key_state")) {
        return { rowCount: 1, rows: [{ key_version: 2 }] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const result = await createPostgresWorkflowSyncRepository(pool).writeRecord(
      {
        accountId: syncTestAccountId,
        clientKeyVersion: 1,
        resourceId: syncTestEnvelope().resourceId,
        operation: "put",
        item: syncTestEnvelope(),
        precondition: { kind: "create" },
        idempotencyKey: syncTestRequestId(109),
        requestHash: "f".repeat(64),
        ciphertextBytes: 16,
        maximumRecords: 50,
        maximumAccountBytes: 2 * 1_024 * 1_024,
        maximumWritesPerHour: 120,
        quotaExemptResourceId: "00000000-0000-4000-8000-000000000099",
        now: 10_000,
      },
    );
    expect(result).toEqual({ status: "invalid_key_version" });
    expect(query.mock.calls[1]?.[0]).toContain("pg_advisory_xact_lock");
    expect(query.mock.calls[2]?.[0]).toContain("account_sync_key_state");
    expect(
      query.mock.calls.some(([sql]) =>
        String(sql).includes("INSERT INTO workflow_sync_record"),
      ),
    ).toBe(false);
  });

  it("locks per account and keeps ciphertext out of idempotency records", async () => {
    let operationValues: unknown[] = [];
    const { pool, query } = postgresPool((sql, values) => {
      if (
        sql.includes("pg_advisory_xact_lock") ||
        sql.includes("DELETE FROM workflow_sync") ||
        sql.includes("INSERT INTO workflow_sync_record") ||
        sql.includes("INSERT INTO workflow_sync_write_event")
      ) {
        return { rowCount: 1, rows: [{}] };
      }
      if (sql.includes("FROM account_sync_key_state")) {
        return { rowCount: 1, rows: [{ key_version: 1 }] };
      }
      if (sql.includes("FROM workflow_sync_operation")) {
        return { rowCount: 0, rows: [] };
      }
      if (
        sql.includes("FROM workflow_sync_record") &&
        sql.includes("FOR UPDATE")
      ) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("count(*)::integer AS records")) {
        return { rowCount: 1, rows: [{ records: 0, bytes: "0" }] };
      }
      if (sql.includes("count(*)::integer AS count")) {
        return { rowCount: 1, rows: [{ count: 0, oldest: null }] };
      }
      if (sql.includes("INSERT INTO workflow_sync_operation")) {
        operationValues = values ?? [];
        return { rowCount: 1, rows: [] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const result = await createPostgresWorkflowSyncRepository(pool).writeRecord(
      {
        accountId: syncTestAccountId,
        clientKeyVersion: 1,
        resourceId: syncTestEnvelope().resourceId,
        operation: "put",
        item: syncTestEnvelope(),
        precondition: { kind: "create" },
        idempotencyKey: syncTestRequestId(110),
        requestHash: "f".repeat(64),
        ciphertextBytes: 16,
        maximumRecords: 50,
        maximumAccountBytes: 2 * 1_024 * 1_024,
        maximumWritesPerHour: 120,
        quotaExemptResourceId: "00000000-0000-4000-8000-000000000099",
        now: 10_000,
      },
    );
    expect(result).toEqual({
      status: "created",
      httpStatus: 201,
      etag: '"revision:1"',
    });
    expect(query.mock.calls[1]?.[0]).toContain("pg_advisory_xact_lock");
    expect(operationValues).not.toContain(syncTestEnvelope().ciphertext);
    expect(operationValues).toContain("f".repeat(64));
  });

  it("returns a stale ETag conflict before any write", async () => {
    const { pool, query } = postgresPool((sql) => {
      if (
        sql.includes("pg_advisory_xact_lock") ||
        sql.includes("DELETE FROM workflow_sync")
      ) {
        return { rowCount: 1, rows: [{}] };
      }
      if (sql.includes("FROM account_sync_key_state")) {
        return { rowCount: 1, rows: [{ key_version: 1 }] };
      }
      if (sql.includes("FROM workflow_sync_operation")) {
        return { rowCount: 0, rows: [] };
      }
      if (
        sql.includes("FROM workflow_sync_record") &&
        sql.includes("FOR UPDATE")
      ) {
        return {
          rowCount: 1,
          rows: [
            { kind: "encrypted-workflow", ciphertext_bytes: 16, revision: 2 },
          ],
        };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const result = await createPostgresWorkflowSyncRepository(pool).writeRecord(
      {
        accountId: syncTestAccountId,
        clientKeyVersion: 1,
        resourceId: syncTestEnvelope().resourceId,
        operation: "put",
        item: syncTestEnvelope({ updatedAt: 2_000 }),
        precondition: { kind: "match", etag: '"revision:1"' },
        idempotencyKey: syncTestRequestId(111),
        requestHash: "e".repeat(64),
        ciphertextBytes: 16,
        maximumRecords: 50,
        maximumAccountBytes: 2 * 1_024 * 1_024,
        maximumWritesPerHour: 120,
        quotaExemptResourceId: "00000000-0000-4000-8000-000000000099",
        now: 10_000,
      },
    );
    expect(result).toEqual({ status: "conflict", currentEtag: '"revision:2"' });
    expect(
      query.mock.calls.some(([sql]) =>
        String(sql).includes("INSERT INTO workflow_sync_record"),
      ),
    ).toBe(false);
  });
});
