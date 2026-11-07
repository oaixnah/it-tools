import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";

import { createPostgresAccountLifecycleRepository } from "./repository";

const accountId = "00000000-0000-4000-8000-000000000001";
const requestId = "00000000-0000-4000-8000-000000000002";
const workerId = "00000000-0000-4000-8000-000000000003";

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
  const pool = {
    connect: vi.fn(async () => client),
    query: vi.fn(async (sql: string, values?: unknown[]) =>
      handler(sql, values),
    ),
  } as unknown as Pool;
  return { pool, query };
}

describe("PostgreSQL account lifecycle repository", () => {
  it("durably queues regional cleanup before deleting the account row", async () => {
    let jobValues: unknown[] = [];
    const { pool, query } = postgresPool((sql, values) => {
      if (
        sql.includes("pg_advisory_xact_lock") ||
        sql.includes("DELETE FROM account_deletion_marker") ||
        sql.includes("INSERT INTO account_deletion_marker") ||
        sql.includes("DELETE FROM auth_user")
      ) {
        return { rowCount: 1, rows: [{}] };
      }
      if (sql.includes("FROM account_deletion_marker")) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("SELECT id FROM auth_user")) {
        return { rowCount: 1, rows: [{ id: accountId }] };
      }
      if (sql.includes("FROM billing_customer")) {
        return { rowCount: 1, rows: [{ stripe_customer_id: "cus_private" }] };
      }
      if (sql.includes("INSERT INTO account_deletion_job")) {
        jobValues = values ?? [];
        return { rowCount: 1, rows: [{}] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    await expect(
      createPostgresAccountLifecycleRepository(pool).deleteAccount({
        accountId,
        requestId,
        accountHash: "a".repeat(64),
        deploymentRegion: "global",
        now: 10_000,
        replayUntil: 20_000,
      }),
    ).resolves.toBe("accepted");
    expect(jobValues.slice(0, 5)).toEqual([
      requestId,
      accountId,
      "a".repeat(64),
      "global",
      "cus_private",
    ]);
    const statements = query.mock.calls.map(([sql]) => String(sql));
    expect(
      statements.findIndex((sql) => sql.includes("account_deletion_job")),
    ).toBeLessThan(
      statements.findIndex((sql) => sql.includes("DELETE FROM auth_user")),
    );
  });

  it("leases due jobs with a skip-locked transaction and no retry ceiling", async () => {
    const { pool, query } = postgresPool((sql) => {
      if (sql.includes("SET status = 'pending'")) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("FOR UPDATE SKIP LOCKED")) {
        return { rowCount: 1, rows: [{ request_id: requestId }] };
      }
      if (sql.includes("SET status = 'leased'")) {
        return {
          rowCount: 1,
          rows: [
            {
              request_id: requestId,
              account_id: accountId,
              account_hash: "a".repeat(64),
              deployment_region: "global",
              billing_customer_id: null,
              attempts: 101,
              requested_at: new Date(1_000),
              completed_at: new Date(1_000),
              replay_until: new Date(2_000),
              lease_id: workerId,
            },
          ],
        };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    await expect(
      createPostgresAccountLifecycleRepository(pool).claimAccountDeletionJob({
        workerId,
        now: 10_000,
        leaseMs: 60_000,
      }),
    ).resolves.toMatchObject({ requestId, attempts: 101, leaseId: workerId });
    const claimSql = query.mock.calls
      .map(([sql]) => String(sql))
      .find((sql) => sql.includes("FOR UPDATE SKIP LOCKED"));
    expect(claimSql).not.toContain("attempts <");
  });
});
