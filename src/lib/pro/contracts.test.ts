import { describe, expect, it } from "vitest";

import {
  automationApiFeature,
  automationApiMaximumKeys,
  automationApiProRunsPerHour,
  automationApiTeamRunsPerHour,
  createWorkflowSyncTombstone,
  getAutomationApiAccess,
  getTeamSpaceAccess,
  getWorkflowSyncAccess,
  isEncryptedWorkflowSyncEnvelope,
  isProApiError,
  isProEntitlementSnapshot,
  isStrongWorkflowEtag,
  isWorkflowSyncListResponse,
  isWorkflowSyncRecord,
  workflowSyncMaximumAccountBytes,
  workflowSyncMaximumRecords,
  workflowSyncMaximumWritesPerHour,
} from "./contracts";

const accountId = "00000000-0000-4000-8000-000000000001";
const resourceId = "00000000-0000-4000-8000-000000000002";
const deviceId = "00000000-0000-4000-8000-000000000003";

function entitlement(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 3,
    accountId,
    plan: "pro",
    billingState: "active",
    features: ["encrypted-workflow-sync", automationApiFeature],
    access: {
      workflowSync: "write",
      workflowSyncEndsAt: null,
      automationApi: "write",
    },
    limits: {
      workflowSyncRecords: workflowSyncMaximumRecords,
      workflowSyncBytes: workflowSyncMaximumAccountBytes,
      workflowSyncWritesPerHour: workflowSyncMaximumWritesPerHour,
      automationApiKeys: automationApiMaximumKeys,
      automationApiRunsPerHour: automationApiProRunsPerHour,
    },
    revision: 1,
    issuedAt: 1_000,
    expiresAt: 901_000,
    ...overrides,
  };
}

function envelope() {
  return {
    schemaVersion: 1,
    kind: "encrypted-workflow",
    resourceId,
    ownerId: accountId,
    keyVersion: 1,
    contentVersion: 1,
    algorithm: "A256GCM",
    iv: "AAAAAAAAAAAAAAAA",
    ciphertext: "AAAAAAAAAAAAAAAAAAAAAA",
    updatedAt: 2_000,
    deviceId,
  };
}

function access(value: unknown, now: number) {
  if (!isProEntitlementSnapshot(value)) {
    throw new Error("Expected a valid entitlement fixture.");
  }
  return getWorkflowSyncAccess(value, now);
}

describe("Pro entitlement contract", () => {
  it("accepts exact active, past-due, and free snapshots", () => {
    const active = entitlement();
    const pastDue = entitlement({
      billingState: "past_due",
      features: ["encrypted-workflow-sync"],
      access: {
        workflowSync: "read",
        workflowSyncEndsAt: 500_000,
        automationApi: "none",
      },
      limits: {
        workflowSyncRecords: workflowSyncMaximumRecords,
        workflowSyncBytes: workflowSyncMaximumAccountBytes,
        workflowSyncWritesPerHour: 0,
        automationApiKeys: 0,
        automationApiRunsPerHour: 0,
      },
    });
    const free = entitlement({
      plan: "free",
      billingState: "none",
      features: [],
      access: {
        workflowSync: "none",
        workflowSyncEndsAt: null,
        automationApi: "none",
      },
      limits: {
        workflowSyncRecords: 0,
        workflowSyncBytes: 0,
        workflowSyncWritesPerHour: 0,
        automationApiKeys: 0,
        automationApiRunsPerHour: 0,
      },
    });
    expect(isProEntitlementSnapshot(active)).toBe(true);
    expect(isProEntitlementSnapshot(pastDue)).toBe(true);
    expect(isProEntitlementSnapshot(free)).toBe(true);
    expect(access(active, 2_000)).toEqual({
      read: true,
      write: true,
    });
    expect(getAutomationApiAccess(active as never, 2_000)).toEqual({
      write: true,
      maximumKeys: automationApiMaximumKeys,
      runsPerHour: automationApiProRunsPerHour,
    });
    expect(access(pastDue, 2_000)).toEqual({
      read: true,
      write: false,
    });
    expect(access(pastDue, 500_000)).toEqual({
      read: false,
      write: false,
    });
    expect(access(free, 2_000)).toEqual({
      read: false,
      write: false,
    });
  });

  it("rejects stale, contradictory, duplicate, and widened snapshots", () => {
    expect(isProEntitlementSnapshot(entitlement({ schemaVersion: 1 }))).toBe(
      false,
    );
    expect(isProEntitlementSnapshot(entitlement({ expiresAt: 901_001 }))).toBe(
      false,
    );
    expect(isProEntitlementSnapshot(entitlement({ plan: "free" }))).toBe(false);
    expect(
      isProEntitlementSnapshot(
        entitlement({
          billingState: "past_due",
          access: {
            workflowSync: "read",
            workflowSyncEndsAt: 500_000,
            automationApi: "none",
          },
        }),
      ),
    ).toBe(false);
    expect(
      isProEntitlementSnapshot(
        entitlement({
          features: ["encrypted-workflow-sync", "encrypted-workflow-sync"],
        }),
      ),
    ).toBe(false);
    expect(
      isProEntitlementSnapshot({ ...entitlement(), serverRole: "admin" }),
    ).toBe(false);
    expect(getWorkflowSyncAccess(entitlement() as never, 901_000)).toEqual({
      read: false,
      write: false,
    });
  });

  it("derives Team space access only from a valid Team billing state", () => {
    const activeTeam = entitlement({
      plan: "team",
      limits: {
        workflowSyncRecords: workflowSyncMaximumRecords,
        workflowSyncBytes: workflowSyncMaximumAccountBytes,
        workflowSyncWritesPerHour: workflowSyncMaximumWritesPerHour,
        automationApiKeys: automationApiMaximumKeys,
        automationApiRunsPerHour: automationApiTeamRunsPerHour,
      },
    });
    const readOnlyTeam = entitlement({
      plan: "team",
      billingState: "past_due",
      features: ["encrypted-workflow-sync"],
      access: {
        workflowSync: "read",
        workflowSyncEndsAt: 500_000,
        automationApi: "none",
      },
      limits: {
        workflowSyncRecords: workflowSyncMaximumRecords,
        workflowSyncBytes: workflowSyncMaximumAccountBytes,
        workflowSyncWritesPerHour: 0,
        automationApiKeys: 0,
        automationApiRunsPerHour: 0,
      },
    });
    expect(getTeamSpaceAccess(activeTeam as never, 2_000)).toEqual({
      read: true,
      write: true,
    });
    expect(getTeamSpaceAccess(readOnlyTeam as never, 2_000)).toEqual({
      read: true,
      write: false,
    });
    expect(getTeamSpaceAccess(entitlement() as never, 2_000)).toEqual({
      read: false,
      write: false,
    });
  });
});

describe("encrypted workflow sync wire contract", () => {
  it("accepts only exact public API error envelopes", () => {
    const error = {
      schemaVersion: 1,
      ok: false,
      error: "SYNC_CONFLICT",
      requestId: "00000000-0000-4000-8000-000000000009",
    };
    expect(isProApiError(error)).toBe(true);
    expect(isProApiError({ ...error, ciphertext: "must-not-pass" })).toBe(
      false,
    );
  });

  it("accepts canonical envelopes, strong ETags, and bounded lists", () => {
    const item = envelope();
    const record = { schemaVersion: 1, etag: '"revision:1"', item };
    expect(isEncryptedWorkflowSyncEnvelope(item)).toBe(true);
    expect(isStrongWorkflowEtag(record.etag)).toBe(true);
    expect(isWorkflowSyncRecord(record)).toBe(true);
    expect(
      isWorkflowSyncListResponse({
        schemaVersion: 1,
        records: [record],
        cursor: "next_1",
        serverTime: 3_000,
      }),
    ).toBe(true);
  });

  it("rejects malformed encodings, weak ETags, extra fields, and oversized lists", () => {
    expect(isEncryptedWorkflowSyncEnvelope({ ...envelope(), iv: "A" })).toBe(
      false,
    );
    expect(
      isEncryptedWorkflowSyncEnvelope({ ...envelope(), ciphertext: "AB" }),
    ).toBe(false);
    expect(
      isEncryptedWorkflowSyncEnvelope({ ...envelope(), plaintext: "secret" }),
    ).toBe(false);
    expect(isStrongWorkflowEtag('W/"revision:1"')).toBe(false);
    const record = {
      schemaVersion: 1,
      etag: '"revision:1"',
      item: envelope(),
    };
    expect(
      isWorkflowSyncListResponse({
        schemaVersion: 1,
        records: Array.from(
          { length: workflowSyncMaximumRecords + 1 },
          () => record,
        ),
        cursor: null,
        serverTime: 3_000,
      }),
    ).toBe(false);
  });

  it("creates content-free tombstones and rejects ciphertext additions", () => {
    const tombstone = createWorkflowSyncTombstone({
      resourceId,
      ownerId: accountId,
      deviceId,
      deletedAt: 4_000,
    });
    expect(tombstone).toEqual({
      schemaVersion: 1,
      kind: "workflow-tombstone",
      resourceId,
      ownerId: accountId,
      deletedAt: 4_000,
      deviceId,
    });
    expect(
      isWorkflowSyncRecord({
        schemaVersion: 1,
        etag: '"revision:2"',
        item: { ...tombstone, ciphertext: "AAAAAAAAAAAAAAAAAAAAAA" },
      }),
    ).toBe(false);
  });
});
