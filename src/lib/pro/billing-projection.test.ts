import { describe, expect, it } from "vitest";

import {
  billingCanceledReadWindowMs,
  billingPastDueReadGraceMs,
  deriveProEntitlementSnapshot,
  isBillingSubscriptionProjection,
} from "./billing-projection";
import { getAutomationApiAccess, getWorkflowSyncAccess } from "./contracts";

const accountId = "00000000-0000-4000-8000-000000000001";

function projection(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    source: "stripe",
    sourceCustomerId: "cus_123",
    sourceSubscriptionId: "sub_123",
    sourceEventId: "evt_123",
    sourceEventCreatedAt: 9_000,
    accountId,
    plan: "pro",
    status: "active",
    statusChangedAt: 8_000,
    currentPeriodEndsAt: 3_000_000,
    trialEndsAt: null,
    cancelAtPeriodEnd: false,
    revision: 3,
    updatedAt: 10_000,
    ...overrides,
  };
}

function derived(value: unknown, now: number) {
  const result = deriveProEntitlementSnapshot(accountId, value, now);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

describe("billing subscription projection contract", () => {
  it("accepts exact provider references and rejects secrets or stale observations", () => {
    expect(isBillingSubscriptionProjection(projection())).toBe(true);
    expect(
      isBillingSubscriptionProjection({ ...projection(), apiKey: "sk_live_x" }),
    ).toBe(false);
    expect(
      isBillingSubscriptionProjection(
        projection({ sourceEventCreatedAt: 10_001 }),
      ),
    ).toBe(false);
    expect(
      isBillingSubscriptionProjection(
        projection({ status: "trialing", trialEndsAt: null }),
      ),
    ).toBe(false);
    expect(
      isBillingSubscriptionProjection(projection({ status: "unknown" })),
    ).toBe(false);
  });

  it("derives free, trialing, and active write access", () => {
    const free = derived(null, 10_000);
    expect(free).toMatchObject({
      plan: "free",
      billingState: "none",
      features: [],
      access: { workflowSync: "none" },
    });
    const trial = derived(
      projection({ status: "trialing", trialEndsAt: 20_000 }),
      10_000,
    );
    expect(trial).toMatchObject({
      billingState: "trialing",
      access: { workflowSync: "write", automationApi: "write" },
    });
    expect(getWorkflowSyncAccess(trial, 10_001)).toEqual({
      read: true,
      write: true,
    });
    expect(getAutomationApiAccess(trial, 10_001).write).toBe(true);
    expect(derived(projection(), 10_000)).toMatchObject({
      billingState: "active",
      access: { workflowSync: "write", automationApi: "write" },
    });
  });

  it("makes past-due accounts read-only for seven days", () => {
    const statusChangedAt = 10_000;
    const duringGrace = derived(
      projection({ status: "past_due", statusChangedAt }),
      statusChangedAt + billingPastDueReadGraceMs - 1,
    );
    expect(duringGrace).toMatchObject({
      billingState: "past_due",
      access: {
        workflowSync: "read",
        workflowSyncEndsAt: statusChangedAt + billingPastDueReadGraceMs,
        automationApi: "none",
      },
      limits: { workflowSyncWritesPerHour: 0 },
    });
    const expired = derived(
      projection({ status: "past_due", statusChangedAt }),
      statusChangedAt + billingPastDueReadGraceMs,
    );
    expect(expired).toMatchObject({
      billingState: "canceled",
      access: { workflowSync: "none", workflowSyncEndsAt: null },
    });
  });

  it("offers a thirty-day read/export window after cancellation", () => {
    const statusChangedAt = 10_000;
    const canceled = derived(
      projection({ status: "canceled", statusChangedAt }),
      statusChangedAt + billingCanceledReadWindowMs - 1,
    );
    expect(canceled).toMatchObject({
      billingState: "canceled",
      access: {
        workflowSync: "read",
        workflowSyncEndsAt: statusChangedAt + billingCanceledReadWindowMs,
      },
    });
    expect(
      derived(
        projection({ status: "canceled", statusChangedAt }),
        statusChangedAt + billingCanceledReadWindowMs,
      ),
    ).toMatchObject({ access: { workflowSync: "none" } });
  });

  it("fails closed for incomplete states, malformed data, and account mismatch", () => {
    expect(derived(projection({ status: "incomplete" }), 10_000)).toMatchObject(
      { access: { workflowSync: "none" } },
    );
    expect(
      deriveProEntitlementSnapshot(
        accountId,
        projection({ accountId: "00000000-0000-4000-8000-000000000099" }),
        10_000,
      ),
    ).toEqual({ ok: false, error: "ACCOUNT_MISMATCH" });
    expect(
      deriveProEntitlementSnapshot(
        accountId,
        { ...projection(), token: "x" },
        10_000,
      ),
    ).toEqual({ ok: false, error: "INVALID_PROJECTION" });
  });
});
