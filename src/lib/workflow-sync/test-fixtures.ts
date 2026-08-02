import {
  proContractSchemaVersion,
  proEntitlementSchemaVersion,
  workflowSyncAlgorithm,
  workflowSyncContentVersion,
  workflowSyncFeature,
  workflowSyncMaximumAccountBytes,
  workflowSyncMaximumRecords,
  workflowSyncMaximumWritesPerHour,
  type EncryptedWorkflowSyncEnvelope,
  type ProEntitlementSnapshot,
  type WorkflowSyncEntitlementAccess,
  type WorkflowSyncTombstone,
} from "@/lib/pro/contracts";

export const syncTestAccountId = "00000000-0000-4000-8000-000000000001";
export const syncTestDeviceId = "00000000-0000-4000-8000-000000000002";
export const syncTestResourceId = "00000000-0000-4000-8000-000000000003";

export function syncTestRequestId(value: number) {
  return `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
}

export function syncTestEnvelope(
  overrides: Partial<EncryptedWorkflowSyncEnvelope> = {},
): EncryptedWorkflowSyncEnvelope {
  return {
    schemaVersion: proContractSchemaVersion,
    kind: "encrypted-workflow",
    resourceId: syncTestResourceId,
    ownerId: syncTestAccountId,
    keyVersion: 1,
    contentVersion: workflowSyncContentVersion,
    algorithm: workflowSyncAlgorithm,
    iv: "AAAAAAAAAAAAAAAA",
    ciphertext: "AAAAAAAAAAAAAAAAAAAAAA",
    updatedAt: 1_000,
    deviceId: syncTestDeviceId,
    ...overrides,
  };
}

export function syncTestTombstone(
  overrides: Partial<WorkflowSyncTombstone> = {},
): WorkflowSyncTombstone {
  return {
    schemaVersion: proContractSchemaVersion,
    kind: "workflow-tombstone",
    resourceId: syncTestResourceId,
    ownerId: syncTestAccountId,
    deletedAt: 2_000,
    deviceId: syncTestDeviceId,
    ...overrides,
  };
}

export function syncTestEntitlement(
  access: WorkflowSyncEntitlementAccess = "write",
  now = 10_000,
): ProEntitlementSnapshot {
  const readOnly = access === "read";
  return {
    schemaVersion: proEntitlementSchemaVersion,
    accountId: syncTestAccountId,
    plan: access === "none" ? "free" : "pro",
    billingState: access === "none" ? "none" : readOnly ? "canceled" : "active",
    features: access === "none" ? [] : [workflowSyncFeature],
    access: {
      workflowSync: access,
      workflowSyncEndsAt: readOnly ? now + 60_000 : null,
    },
    limits: {
      workflowSyncRecords: access === "none" ? 0 : workflowSyncMaximumRecords,
      workflowSyncBytes:
        access === "none" ? 0 : workflowSyncMaximumAccountBytes,
      workflowSyncWritesPerHour:
        access === "write" ? workflowSyncMaximumWritesPerHour : 0,
    },
    revision: 1,
    issuedAt: now - 1_000,
    expiresAt: now + 60_000,
  };
}
