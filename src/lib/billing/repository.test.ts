import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";

import { createPostgresBillingRepository } from "./repository";

const accountId = "00000000-0000-4000-8000-000000000001";
const requestId = "00000000-0000-4000-8000-000000000002";

function clientPool(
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

describe("PostgreSQL billing repository", () => {
  it("does not silently consume a trial while another Checkout owns the reservation", async () => {
    const { pool, query } = clientPool((sql) => {
      if (sql.includes("pg_advisory_xact_lock")) {
        return { rowCount: 1, rows: [{}] };
      }
      if (sql.includes("FROM billing_operation")) {
        return { rowCount: 1, rows: [{ trial_eligible: null }] };
      }
      if (sql.includes("FROM billing_customer")) {
        return {
          rowCount: 1,
          rows: [
            {
              trial_used_at: null,
              trial_reservation_id: "00000000-0000-4000-8000-000000000099",
              trial_reservation_expires_at: new Date(100_000),
            },
          ],
        };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    await expect(
      createPostgresBillingRepository(pool).reserveCheckoutTrial(
        accountId,
        requestId,
        10_000,
        1_810_000,
      ),
    ).resolves.toEqual({ eligible: false, retryAfterSeconds: 90 });
    expect(
      query.mock.calls.some(([sql]) =>
        String(sql).includes("SET trial_eligible = true"),
      ),
    ).toBe(false);
  });

  it("preserves a newer status-change timestamp when an older event arrives", async () => {
    let projectionValues: unknown[] = [];
    const { pool } = clientPool((sql, values) => {
      if (sql.includes("FROM billing_customer")) {
        return { rowCount: 1, rows: [{ account_id: accountId }] };
      }
      if (sql.includes("FROM billing_subscription")) {
        return {
          rowCount: 1,
          rows: [
            {
              status: "active",
              status_changed_at: new Date(12_000),
              revision: 2,
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO billing_subscription")) {
        projectionValues = values ?? [];
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes("UPDATE billing_webhook_event")) {
        return { rowCount: 1, rows: [] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    await expect(
      createPostgresBillingRepository(pool).applySubscription({
        sourceCustomerId: "cus_123",
        sourceSubscriptionId: "sub_123",
        sourceEventId: "evt_123",
        sourceEventCreatedAt: 8_000,
        plan: "pro",
        status: "active",
        currentPeriodEndsAt: 100_000,
        trialEndsAt: null,
        cancelAtPeriodEnd: false,
        updatedAt: 10_000,
      }),
    ).resolves.toBe("applied");
    expect((projectionValues[7] as Date).getTime()).toBe(12_000);
    expect(projectionValues[11]).toBe(3);
    expect((projectionValues[12] as Date).getTime()).toBe(12_000);
  });
});
