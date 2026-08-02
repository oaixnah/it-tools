import type { Pool, PoolClient } from "pg";

import {
  billingProjectionSchemaVersion,
  isBillingSubscriptionProjection,
  type BillingProviderStatus,
  type BillingSubscriptionProjection,
} from "@/lib/pro/billing-projection";

export type BillingOperationKind = "checkout" | "portal";

export type BillingOperationReservation =
  | { status: "accepted" | "replayed" }
  | { status: "rate_limited"; retryAfterSeconds: number };

export type BillingWebhookClaim = "claimed" | "processed" | "busy";

export type BillingTrialReservation =
  { eligible: boolean } | { eligible: false; retryAfterSeconds: number };

export interface BillingSubscriptionUpdate {
  sourceCustomerId: string;
  sourceSubscriptionId: string;
  sourceEventId: string;
  sourceEventCreatedAt: number;
  plan: "pro";
  status: BillingProviderStatus;
  currentPeriodEndsAt: number | null;
  trialEndsAt: number | null;
  cancelAtPeriodEnd: boolean;
  updatedAt: number;
}

export interface BillingRepository {
  readCustomerId(accountId: string): Promise<string | null>;
  saveCustomerId(
    accountId: string,
    customerId: string,
    now: number,
  ): Promise<string>;
  reserveOperation(
    accountId: string,
    requestId: string,
    kind: BillingOperationKind,
    now: number,
  ): Promise<BillingOperationReservation>;
  reserveCheckoutTrial(
    accountId: string,
    requestId: string,
    now: number,
    expiresAt: number,
  ): Promise<BillingTrialReservation>;
  claimWebhookEvent(
    eventId: string,
    eventCreatedAt: number,
    now: number,
  ): Promise<BillingWebhookClaim>;
  failWebhookEvent(eventId: string, now: number): Promise<void>;
  applySubscription(
    update: BillingSubscriptionUpdate,
  ): Promise<"applied" | "ignored">;
  readSubscription(
    accountId: string,
  ): Promise<BillingSubscriptionProjection | null>;
}

function toTimestamp(value: unknown) {
  if (value instanceof Date) return value.getTime();
  if (typeof value !== "string" && typeof value !== "number") return null;
  const timestamp = new Date(value).getTime();
  return Number.isSafeInteger(timestamp) && timestamp >= 0 ? timestamp : null;
}

function toNullableTimestamp(value: unknown) {
  return value === null ? null : toTimestamp(value);
}

function rowToProjection(row: Record<string, unknown>) {
  const projection: BillingSubscriptionProjection = {
    schemaVersion: billingProjectionSchemaVersion,
    source: "stripe",
    sourceCustomerId: String(row.stripe_customer_id ?? ""),
    sourceSubscriptionId: String(row.stripe_subscription_id ?? ""),
    sourceEventId: String(row.source_event_id ?? ""),
    sourceEventCreatedAt: toTimestamp(row.source_event_created_at) ?? -1,
    accountId: String(row.account_id ?? ""),
    plan: String(row.plan ?? "") as BillingSubscriptionProjection["plan"],
    status: String(row.status ?? "") as BillingSubscriptionProjection["status"],
    statusChangedAt: toTimestamp(row.status_changed_at) ?? -1,
    currentPeriodEndsAt: toNullableTimestamp(row.current_period_ends_at),
    trialEndsAt: toNullableTimestamp(row.trial_ends_at),
    cancelAtPeriodEnd: row.cancel_at_period_end === true,
    revision: Number(row.revision),
    updatedAt: toTimestamp(row.updated_at) ?? -1,
  };
  return isBillingSubscriptionProjection(projection) ? projection : null;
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

export function createPostgresBillingRepository(pool: Pool): BillingRepository {
  return {
    async readCustomerId(accountId) {
      const result = await pool.query(
        `SELECT stripe_customer_id
           FROM billing_customer
          WHERE account_id = $1`,
        [accountId],
      );
      return result.rows[0]?.stripe_customer_id ?? null;
    },
    async saveCustomerId(accountId, customerId, now) {
      const result = await pool.query(
        `INSERT INTO billing_customer (
           account_id, stripe_customer_id, created_at, updated_at
         ) VALUES ($1, $2, $3, $3)
         ON CONFLICT (account_id) DO UPDATE
           SET updated_at = EXCLUDED.updated_at
         RETURNING stripe_customer_id`,
        [accountId, customerId, new Date(now)],
      );
      return String(result.rows[0].stripe_customer_id);
    },
    async reserveOperation(accountId, requestId, kind, now) {
      return transaction(pool, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [accountId],
        );
        await client.query(
          "DELETE FROM billing_operation WHERE created_at < $1",
          [new Date(now - 24 * 60 * 60 * 1_000)],
        );
        const existing = await client.query(
          `SELECT account_id, kind
             FROM billing_operation
            WHERE request_id = $1`,
          [requestId],
        );
        if (existing.rowCount) {
          return existing.rows[0].account_id === accountId &&
            existing.rows[0].kind === kind
            ? { status: "replayed" as const }
            : { status: "rate_limited" as const, retryAfterSeconds: 600 };
        }
        const windowStartedAt = now - 10 * 60 * 1_000;
        const limit = kind === "checkout" ? 5 : 10;
        const recent = await client.query(
          `SELECT count(*)::integer AS count, min(created_at) AS oldest
             FROM billing_operation
            WHERE account_id = $1 AND kind = $2 AND created_at >= $3`,
          [accountId, kind, new Date(windowStartedAt)],
        );
        if (Number(recent.rows[0].count) >= limit) {
          const oldest = toTimestamp(recent.rows[0].oldest) ?? now;
          return {
            status: "rate_limited" as const,
            retryAfterSeconds: Math.max(
              1,
              Math.ceil((oldest + 10 * 60 * 1_000 - now) / 1_000),
            ),
          };
        }
        await client.query(
          `INSERT INTO billing_operation (
             request_id, account_id, kind, created_at
           ) VALUES ($1, $2, $3, $4)`,
          [requestId, accountId, kind, new Date(now)],
        );
        return { status: "accepted" as const };
      });
    },
    async reserveCheckoutTrial(accountId, requestId, now, expiresAt) {
      return transaction(pool, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [accountId],
        );
        const operation = await client.query(
          `SELECT trial_eligible
             FROM billing_operation
            WHERE request_id = $1 AND account_id = $2 AND kind = 'checkout'
            FOR UPDATE`,
          [requestId, accountId],
        );
        if (!operation.rowCount) return { eligible: false };
        if (operation.rows[0].trial_eligible !== null) {
          return { eligible: operation.rows[0].trial_eligible === true };
        }
        const customer = await client.query(
          `SELECT trial_used_at, trial_reservation_id,
                  trial_reservation_expires_at
             FROM billing_customer
            WHERE account_id = $1
            FOR UPDATE`,
          [accountId],
        );
        if (!customer.rowCount || customer.rows[0].trial_used_at !== null) {
          await client.query(
            `UPDATE billing_operation
                SET trial_eligible = false
              WHERE request_id = $1`,
            [requestId],
          );
          return { eligible: false };
        }
        const reservedUntil = toNullableTimestamp(
          customer.rows[0].trial_reservation_expires_at,
        );
        const reservedBy = customer.rows[0].trial_reservation_id;
        if (
          reservedUntil !== null &&
          reservedUntil > now &&
          reservedBy !== requestId
        ) {
          return {
            eligible: false,
            retryAfterSeconds: Math.max(
              1,
              Math.ceil((reservedUntil - now) / 1_000),
            ),
          };
        }
        await client.query(
          `UPDATE billing_customer
              SET trial_reservation_id = $2,
                  trial_reservation_expires_at = $4,
                  updated_at = $3
            WHERE account_id = $1`,
          [accountId, requestId, new Date(now), new Date(expiresAt)],
        );
        await client.query(
          `UPDATE billing_operation
              SET trial_eligible = true
            WHERE request_id = $1`,
          [requestId],
        );
        return { eligible: true };
      });
    },
    async claimWebhookEvent(eventId, eventCreatedAt, now) {
      return transaction(pool, async (client) => {
        await client.query(
          `DELETE FROM billing_webhook_event
            WHERE received_at < $1 AND state IN ('processed', 'ignored')`,
          [new Date(now - 90 * 24 * 60 * 60 * 1_000)],
        );
        const inserted = await client.query(
          `INSERT INTO billing_webhook_event (
             stripe_event_id, event_created_at, state, received_at, updated_at
           ) VALUES ($1, $2, 'processing', $3, $3)
           ON CONFLICT (stripe_event_id) DO NOTHING
           RETURNING stripe_event_id`,
          [eventId, new Date(eventCreatedAt), new Date(now)],
        );
        if (inserted.rowCount) return "claimed";
        const existing = await client.query(
          `SELECT state, updated_at
             FROM billing_webhook_event
            WHERE stripe_event_id = $1
            FOR UPDATE`,
          [eventId],
        );
        const state = String(existing.rows[0]?.state ?? "");
        if (state === "processed" || state === "ignored") return "processed";
        const updatedAt = toTimestamp(existing.rows[0]?.updated_at) ?? now;
        if (state === "processing" && updatedAt > now - 5 * 60 * 1_000) {
          return "busy";
        }
        await client.query(
          `UPDATE billing_webhook_event
              SET state = 'processing', updated_at = $2
            WHERE stripe_event_id = $1`,
          [eventId, new Date(now)],
        );
        return "claimed";
      });
    },
    async failWebhookEvent(eventId, now) {
      await pool.query(
        `UPDATE billing_webhook_event
            SET state = 'failed', updated_at = $2
          WHERE stripe_event_id = $1 AND state = 'processing'`,
        [eventId, new Date(now)],
      );
    },
    async applySubscription(update) {
      return transaction(pool, async (client) => {
        const customer = await client.query(
          `SELECT account_id
             FROM billing_customer
            WHERE stripe_customer_id = $1
            FOR UPDATE`,
          [update.sourceCustomerId],
        );
        if (!customer.rowCount) {
          await client.query(
            `UPDATE billing_webhook_event
                SET state = 'ignored', processed_at = $2, updated_at = $2
              WHERE stripe_event_id = $1`,
            [update.sourceEventId, new Date(update.updatedAt)],
          );
          return "ignored";
        }
        const accountId = String(customer.rows[0].account_id);
        const existing = await client.query(
          `SELECT status, status_changed_at, revision
             FROM billing_subscription
            WHERE account_id = $1
            FOR UPDATE`,
          [accountId],
        );
        const unchanged = existing.rows[0]?.status === update.status;
        const statusChangedAt = unchanged
          ? (toTimestamp(existing.rows[0].status_changed_at) ??
            update.sourceEventCreatedAt)
          : update.sourceEventCreatedAt;
        const projectionUpdatedAt = Math.max(
          update.updatedAt,
          update.sourceEventCreatedAt,
          statusChangedAt,
        );
        const revision = Number(existing.rows[0]?.revision ?? 0) + 1;
        await client.query(
          `INSERT INTO billing_subscription (
             account_id, stripe_customer_id, stripe_subscription_id,
             source_event_id, source_event_created_at, plan, status,
             status_changed_at, current_period_ends_at, trial_ends_at,
             cancel_at_period_end, revision, updated_at
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13
           )
           ON CONFLICT (account_id) DO UPDATE SET
             stripe_customer_id = EXCLUDED.stripe_customer_id,
             stripe_subscription_id = EXCLUDED.stripe_subscription_id,
             source_event_id = EXCLUDED.source_event_id,
             source_event_created_at = EXCLUDED.source_event_created_at,
             plan = EXCLUDED.plan,
             status = EXCLUDED.status,
             status_changed_at = EXCLUDED.status_changed_at,
             current_period_ends_at = EXCLUDED.current_period_ends_at,
             trial_ends_at = EXCLUDED.trial_ends_at,
             cancel_at_period_end = EXCLUDED.cancel_at_period_end,
             revision = EXCLUDED.revision,
             updated_at = EXCLUDED.updated_at`,
          [
            accountId,
            update.sourceCustomerId,
            update.sourceSubscriptionId,
            update.sourceEventId,
            new Date(update.sourceEventCreatedAt),
            update.plan,
            update.status,
            new Date(statusChangedAt),
            update.currentPeriodEndsAt === null
              ? null
              : new Date(update.currentPeriodEndsAt),
            update.trialEndsAt === null ? null : new Date(update.trialEndsAt),
            update.cancelAtPeriodEnd,
            revision,
            new Date(projectionUpdatedAt),
          ],
        );
        if (update.trialEndsAt !== null) {
          await client.query(
            `UPDATE billing_customer
                SET trial_used_at = COALESCE(trial_used_at, $2),
                    trial_reservation_id = NULL,
                    trial_reservation_expires_at = NULL,
                    updated_at = $2
              WHERE account_id = $1`,
            [accountId, new Date(projectionUpdatedAt)],
          );
        }
        await client.query(
          `UPDATE billing_webhook_event
              SET state = 'processed', processed_at = $2, updated_at = $2
            WHERE stripe_event_id = $1`,
          [update.sourceEventId, new Date(projectionUpdatedAt)],
        );
        return "applied";
      });
    },
    async readSubscription(accountId) {
      const result = await pool.query(
        `SELECT account_id, stripe_customer_id, stripe_subscription_id,
                source_event_id, source_event_created_at, plan, status,
                status_changed_at, current_period_ends_at, trial_ends_at,
                cancel_at_period_end, revision, updated_at
           FROM billing_subscription
          WHERE account_id = $1`,
        [accountId],
      );
      if (!result.rowCount) return null;
      const projection = rowToProjection(result.rows[0]);
      if (!projection) throw new Error("INVALID_BILLING_PROJECTION");
      return projection;
    },
  };
}
