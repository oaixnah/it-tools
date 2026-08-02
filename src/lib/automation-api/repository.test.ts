import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";

import {
  createPostgresAutomationApiRepository,
  MemoryAutomationApiRepository,
} from "./repository";

const accountId = "00000000-0000-4000-8000-000000000001";
const keyId = "00000000-0000-4000-8000-000000000002";
const requestId = "00000000-0000-4000-8000-000000000003";
const now = 10_000;

function createInput(overrides: Record<string, unknown> = {}) {
  return {
    accountId,
    requestId,
    requestHashes: ["a".repeat(64)],
    keyId,
    keyHashes: ["b".repeat(64)],
    name: "CI",
    displayPrefix: "itt_v1_00000000…",
    now,
    expiresAt: now + 60_000,
    maximumKeys: 10,
    ...overrides,
  };
}

describe("automation API repository", () => {
  it("creates idempotent hashed keys and never returns their verifier", async () => {
    const repository = new MemoryAutomationApiRepository();
    await expect(repository.createKey(createInput())).resolves.toBe("accepted");
    await expect(repository.createKey(createInput())).resolves.toBe("replayed");
    const keys = await repository.listKeys(accountId, now);
    expect(keys).toEqual([
      expect.objectContaining({ id: keyId, displayPrefix: "itt_v1_00000000…" }),
    ]);
    expect(JSON.stringify(keys)).not.toContain("b".repeat(64));
  });

  it("enforces active-key quota and immediate revocation", async () => {
    const repository = new MemoryAutomationApiRepository();
    await repository.createKey(createInput({ maximumKeys: 1 }));
    await expect(
      repository.createKey(
        createInput({
          keyId: "00000000-0000-4000-8000-000000000004",
          requestId: "00000000-0000-4000-8000-000000000005",
          maximumKeys: 1,
        }),
      ),
    ).resolves.toBe("quota_exceeded");
    await expect(
      repository.revokeKey({
        accountId,
        keyId,
        requestId: "00000000-0000-4000-8000-000000000006",
        requestHashes: ["c".repeat(64)],
        now,
      }),
    ).resolves.toBe("accepted");
    await expect(
      repository.authenticateKey({
        keyId,
        keyHashes: ["b".repeat(64)],
        now,
      }),
    ).resolves.toBeNull();
  });

  it("does not charge idempotent replays and returns a bounded retry delay", async () => {
    const repository = new MemoryAutomationApiRepository();
    await repository.createKey(createInput());
    const reservation = {
      accountId,
      keyId,
      keyHash: "b".repeat(64),
      replacementKeyHash: null,
      requestId: "00000000-0000-4000-8000-000000000007",
      requestHashes: ["d".repeat(64)],
      now,
      maximumKeyRunsPerHour: 1,
      maximumAccountRunsPerHour: 2,
    };
    await expect(repository.reserveRun(reservation)).resolves.toEqual({
      status: "accepted",
    });
    await expect(repository.reserveRun(reservation)).resolves.toEqual({
      status: "replayed",
    });
    await expect(
      repository.reserveRun({
        ...reservation,
        requestId: "00000000-0000-4000-8000-000000000008",
      }),
    ).resolves.toEqual({ status: "rate_limited", retryAfterSeconds: 3_600 });
    expect(repository.runEvents).toHaveLength(1);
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

describe("PostgreSQL automation API repository", () => {
  it("serializes account usage and stores only fingerprints and timestamps", async () => {
    let operationValues: unknown[] = [];
    let eventValues: unknown[] = [];
    let updateValues: unknown[] = [];
    const { pool, query } = postgresPool((sql, values) => {
      if (
        sql.includes("pg_advisory_xact_lock") ||
        sql.includes("DELETE FROM automation_run")
      ) {
        return { rowCount: 1, rows: [{}] };
      }
      if (sql.includes("UPDATE automation_api_key")) {
        updateValues = values ?? [];
        return { rowCount: 1, rows: [{}] };
      }
      if (
        sql.includes("FROM automation_api_key") &&
        sql.includes("FOR UPDATE")
      ) {
        return { rowCount: 1, rows: [{ account_id: accountId }] };
      }
      if (sql.includes("FROM automation_run_operation")) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("count(*) FILTER")) {
        return {
          rowCount: 1,
          rows: [
            {
              key_count: 0,
              account_count: 0,
              key_oldest: null,
              account_oldest: null,
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO automation_run_operation")) {
        operationValues = values ?? [];
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes("INSERT INTO automation_run_event")) {
        eventValues = values ?? [];
        return { rowCount: 1, rows: [] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const privateInput = '{"private":"never persist"}';
    await expect(
      createPostgresAutomationApiRepository(pool).reserveRun({
        accountId,
        keyId,
        keyHash: "b".repeat(64),
        replacementKeyHash: "e".repeat(64),
        requestId,
        requestHashes: ["d".repeat(64)],
        now,
        maximumKeyRunsPerHour: 60,
        maximumAccountRunsPerHour: 120,
      }),
    ).resolves.toEqual({ status: "accepted" });
    expect(query.mock.calls[1]?.[1]).toEqual([accountId]);
    expect(operationValues).toContain("d".repeat(64));
    expect(eventValues).toEqual([keyId, accountId, new Date(now)]);
    expect(updateValues).toEqual([keyId, new Date(now), "e".repeat(64)]);
    expect(JSON.stringify([...operationValues, ...eventValues])).not.toContain(
      privateInput,
    );
  });

  it("uses the later key or account release time for Retry-After", async () => {
    const { pool } = postgresPool((sql) => {
      if (
        sql.includes("pg_advisory_xact_lock") ||
        sql.includes("DELETE FROM automation_run")
      ) {
        return { rowCount: 1, rows: [{}] };
      }
      if (
        sql.includes("FROM automation_api_key") &&
        sql.includes("FOR UPDATE")
      ) {
        return { rowCount: 1, rows: [{ account_id: accountId }] };
      }
      if (sql.includes("FROM automation_run_operation")) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("count(*) FILTER")) {
        return {
          rowCount: 1,
          rows: [
            {
              key_count: 60,
              account_count: 120,
              key_oldest: new Date(now - 3_000),
              account_oldest: new Date(now - 1_000),
            },
          ],
        };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    await expect(
      createPostgresAutomationApiRepository(pool).reserveRun({
        accountId,
        keyId,
        keyHash: "b".repeat(64),
        replacementKeyHash: null,
        requestId,
        requestHashes: ["d".repeat(64)],
        now,
        maximumKeyRunsPerHour: 60,
        maximumAccountRunsPerHour: 120,
      }),
    ).resolves.toEqual({ status: "rate_limited", retryAfterSeconds: 3_599 });
  });
});
