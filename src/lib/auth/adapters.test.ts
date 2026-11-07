import { describe, expect, it, vi } from "vitest";

import type { BillingRepository } from "@/lib/billing/repository";
import { createBillingAccountEntitlementAdapter } from "./adapters";

const accountId = "00000000-0000-4000-8000-000000000001";

describe("account entitlement adapter", () => {
  it("derives short-lived access without exposing Stripe references", async () => {
    const repository = {
      readSubscription: vi.fn(async () => ({
        schemaVersion: 1,
        source: "stripe",
        sourceCustomerId: "cus_private",
        sourceSubscriptionId: "sub_private",
        sourceEventId: "evt_private",
        sourceEventCreatedAt: 9_000,
        accountId,
        plan: "pro",
        status: "active",
        statusChangedAt: 8_000,
        currentPeriodEndsAt: 1_000_000,
        trialEndsAt: null,
        cancelAtPeriodEnd: false,
        revision: 2,
        updatedAt: 10_000,
      })),
    } as unknown as BillingRepository;
    const snapshot = await createBillingAccountEntitlementAdapter(
      repository,
    ).readEntitlement(accountId, 10_000);
    expect(snapshot).toMatchObject({
      accountId,
      plan: "pro",
      billingState: "active",
      access: { workflowSync: "write" },
      expiresAt: 910_000,
    });
    expect(JSON.stringify(snapshot)).not.toMatch(/cus_|sub_|evt_|stripe/iu);
  });
});
