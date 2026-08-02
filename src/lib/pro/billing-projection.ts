import {
  automationApiFeature,
  automationApiMaximumKeys,
  automationApiProRunsPerHour,
  automationApiTeamRunsPerHour,
  entitlementSnapshotMaximumLifetimeMs,
  isProEntitlementSnapshot,
  isUuid,
  proEntitlementSchemaVersion,
  workflowSyncFeature,
  workflowSyncMaximumAccountBytes,
  workflowSyncMaximumRecords,
  workflowSyncMaximumWritesPerHour,
  type BillingState,
  type ProEntitlementSnapshot,
  type WorkflowSyncEntitlementAccess,
} from "./contracts";

export const billingProjectionSchemaVersion = 1 as const;
export const billingPastDueReadGraceMs = 7 * 24 * 60 * 60 * 1000;
export const billingCanceledReadWindowMs = 30 * 24 * 60 * 60 * 1000;

export type BillingProviderStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid"
  | "paused";

export interface BillingSubscriptionProjection {
  schemaVersion: typeof billingProjectionSchemaVersion;
  source: "stripe";
  sourceCustomerId: string;
  sourceSubscriptionId: string;
  sourceEventId: string;
  sourceEventCreatedAt: number;
  accountId: string;
  plan: "pro" | "team";
  status: BillingProviderStatus;
  statusChangedAt: number;
  currentPeriodEndsAt: number | null;
  trialEndsAt: number | null;
  cancelAtPeriodEnd: boolean;
  revision: number;
  updatedAt: number;
}

export type BillingProjectionResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      error: "INVALID_ACCOUNT" | "INVALID_PROJECTION" | "ACCOUNT_MISMATCH";
    };

function hasExactKeys(value: object, keys: readonly string[]) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return (
    actual.length === expected.length &&
    actual.every((key, index) => key === expected[index])
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isSafeTimestamp(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function isNullableTimestamp(value: unknown) {
  return value === null || isSafeTimestamp(value);
}

function isProviderReference(value: unknown) {
  return (
    typeof value === "string" &&
    value.length >= 3 &&
    value.length <= 255 &&
    /^[A-Za-z0-9_-]+$/u.test(value)
  );
}

export function isBillingSubscriptionProjection(
  value: unknown,
): value is BillingSubscriptionProjection {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      "schemaVersion",
      "source",
      "sourceCustomerId",
      "sourceSubscriptionId",
      "sourceEventId",
      "sourceEventCreatedAt",
      "accountId",
      "plan",
      "status",
      "statusChangedAt",
      "currentPeriodEndsAt",
      "trialEndsAt",
      "cancelAtPeriodEnd",
      "revision",
      "updatedAt",
    ]) ||
    value.schemaVersion !== billingProjectionSchemaVersion ||
    value.source !== "stripe" ||
    !isProviderReference(value.sourceCustomerId) ||
    !isProviderReference(value.sourceSubscriptionId) ||
    !isProviderReference(value.sourceEventId) ||
    !isSafeTimestamp(value.sourceEventCreatedAt) ||
    !isUuid(value.accountId) ||
    !["pro", "team"].includes(String(value.plan)) ||
    ![
      "trialing",
      "active",
      "past_due",
      "canceled",
      "incomplete",
      "incomplete_expired",
      "unpaid",
      "paused",
    ].includes(String(value.status)) ||
    !isSafeTimestamp(value.statusChangedAt) ||
    !isNullableTimestamp(value.currentPeriodEndsAt) ||
    !isNullableTimestamp(value.trialEndsAt) ||
    typeof value.cancelAtPeriodEnd !== "boolean" ||
    !Number.isSafeInteger(value.revision) ||
    Number(value.revision) < 1 ||
    !isSafeTimestamp(value.updatedAt) ||
    Number(value.sourceEventCreatedAt) > Number(value.updatedAt) ||
    Number(value.statusChangedAt) > Number(value.updatedAt)
  ) {
    return false;
  }
  return (
    value.status !== "trialing" ||
    (typeof value.trialEndsAt === "number" &&
      value.trialEndsAt > Number(value.statusChangedAt))
  );
}

function createSnapshot({
  projection,
  accountId,
  now,
  billingState,
  access,
  accessEndsAt,
}: {
  projection: BillingSubscriptionProjection | null;
  accountId: string;
  now: number;
  billingState: BillingState;
  access: WorkflowSyncEntitlementAccess;
  accessEndsAt: number | null;
}) {
  const hasAccess = access !== "none";
  const hasAutomation = access === "write";
  const plan = projection?.plan ?? "free";
  const snapshot: ProEntitlementSnapshot = {
    schemaVersion: proEntitlementSchemaVersion,
    accountId,
    plan,
    billingState,
    features: [
      ...(hasAccess ? [workflowSyncFeature] : []),
      ...(hasAutomation ? [automationApiFeature] : []),
    ],
    access: {
      workflowSync: access,
      workflowSyncEndsAt: accessEndsAt,
      automationApi: hasAutomation ? "write" : "none",
    },
    limits: {
      workflowSyncRecords: hasAccess ? workflowSyncMaximumRecords : 0,
      workflowSyncBytes: hasAccess ? workflowSyncMaximumAccountBytes : 0,
      workflowSyncWritesPerHour:
        access === "write" ? workflowSyncMaximumWritesPerHour : 0,
      automationApiKeys: hasAutomation ? automationApiMaximumKeys : 0,
      automationApiRunsPerHour: hasAutomation
        ? plan === "team"
          ? automationApiTeamRunsPerHour
          : automationApiProRunsPerHour
        : 0,
    },
    revision: projection?.revision ?? 1,
    issuedAt: now,
    expiresAt: now + entitlementSnapshotMaximumLifetimeMs,
  };
  return isProEntitlementSnapshot(snapshot) ? snapshot : null;
}

export function deriveProEntitlementSnapshot(
  accountId: string,
  projectionValue: unknown,
  now = Date.now(),
): BillingProjectionResult<ProEntitlementSnapshot> {
  if (!isUuid(accountId) || !isSafeTimestamp(now)) {
    return { ok: false, error: "INVALID_ACCOUNT" };
  }
  if (projectionValue === null) {
    const free = createSnapshot({
      projection: null,
      accountId,
      now,
      billingState: "none",
      access: "none",
      accessEndsAt: null,
    });
    return free
      ? { ok: true, value: free }
      : { ok: false, error: "INVALID_PROJECTION" };
  }
  if (!isBillingSubscriptionProjection(projectionValue)) {
    return { ok: false, error: "INVALID_PROJECTION" };
  }
  if (projectionValue.accountId !== accountId) {
    return { ok: false, error: "ACCOUNT_MISMATCH" };
  }

  let billingState: BillingState = "canceled";
  let access: WorkflowSyncEntitlementAccess = "none";
  let accessEndsAt: number | null = null;
  if (
    projectionValue.status === "trialing" &&
    projectionValue.trialEndsAt !== null &&
    now < projectionValue.trialEndsAt
  ) {
    billingState = "trialing";
    access = "write";
  } else if (projectionValue.status === "active") {
    billingState = "active";
    access = "write";
  } else if (projectionValue.status === "past_due") {
    const graceEndsAt =
      projectionValue.statusChangedAt + billingPastDueReadGraceMs;
    if (now < graceEndsAt) {
      billingState = "past_due";
      access = "read";
      accessEndsAt = graceEndsAt;
    }
  } else if (
    ["canceled", "unpaid", "paused"].includes(projectionValue.status)
  ) {
    const readEndsAt =
      projectionValue.statusChangedAt + billingCanceledReadWindowMs;
    if (now < readEndsAt) {
      access = "read";
      accessEndsAt = readEndsAt;
    }
  }

  const snapshot = createSnapshot({
    projection: projectionValue,
    accountId,
    now,
    billingState,
    access,
    accessEndsAt,
  });
  return snapshot
    ? { ok: true, value: snapshot }
    : { ok: false, error: "INVALID_PROJECTION" };
}
