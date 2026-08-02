export const proContractSchemaVersion = 1 as const;
export const proEntitlementSchemaVersion = 3 as const;
export const workflowSyncContentVersion = 1 as const;
export const workflowSyncAlgorithm = "A256GCM" as const;
export const workflowSyncFeature = "encrypted-workflow-sync" as const;
export const automationApiFeature = "automation-api" as const;
export const entitlementSnapshotMaximumLifetimeMs = 15 * 60 * 1000;
export const workflowSyncMaximumRecords = 50;
export const workflowSyncMaximumCiphertextBytes = 24 * 1024;
export const workflowSyncMaximumAccountBytes = 2 * 1024 * 1024;
export const workflowSyncMaximumWritesPerHour = 120;
export const workflowSyncTombstoneRetentionDays = 30;
export const automationApiMaximumKeys = 10;
export const automationApiProRunsPerHour = 60;
export const automationApiTeamRunsPerHour = 600;

export type WorkflowSyncEntitlementAccess = "none" | "read" | "write";

export type ProPlan = "free" | "pro" | "team";
export type BillingState =
  "none" | "trialing" | "active" | "past_due" | "canceled";

export interface ProEntitlementSnapshot {
  schemaVersion: typeof proEntitlementSchemaVersion;
  accountId: string;
  plan: ProPlan;
  billingState: BillingState;
  features: Array<typeof workflowSyncFeature | typeof automationApiFeature>;
  access: {
    workflowSync: WorkflowSyncEntitlementAccess;
    workflowSyncEndsAt: number | null;
    automationApi: "none" | "write";
  };
  limits: {
    workflowSyncRecords: number;
    workflowSyncBytes: number;
    workflowSyncWritesPerHour: number;
    automationApiKeys: number;
    automationApiRunsPerHour: number;
  };
  revision: number;
  issuedAt: number;
  expiresAt: number;
}

export interface EncryptedWorkflowSyncEnvelope {
  schemaVersion: typeof proContractSchemaVersion;
  kind: "encrypted-workflow";
  resourceId: string;
  ownerId: string;
  keyVersion: number;
  contentVersion: typeof workflowSyncContentVersion;
  algorithm: typeof workflowSyncAlgorithm;
  iv: string;
  ciphertext: string;
  updatedAt: number;
  deviceId: string;
}

export interface WorkflowSyncTombstone {
  schemaVersion: typeof proContractSchemaVersion;
  kind: "workflow-tombstone";
  resourceId: string;
  ownerId: string;
  deletedAt: number;
  deviceId: string;
}

export type WorkflowSyncItem =
  EncryptedWorkflowSyncEnvelope | WorkflowSyncTombstone;

export interface WorkflowSyncRecord {
  schemaVersion: typeof proContractSchemaVersion;
  etag: string;
  item: WorkflowSyncItem;
}

export interface WorkflowSyncListResponse {
  schemaVersion: typeof proContractSchemaVersion;
  records: WorkflowSyncRecord[];
  cursor: string | null;
  serverTime: number;
}

export type ProApiErrorCode =
  | "INVALID_REQUEST"
  | "UNAUTHENTICATED"
  | "ENTITLEMENT_REQUIRED"
  | "PRECONDITION_REQUIRED"
  | "SYNC_CONFLICT"
  | "QUOTA_EXCEEDED"
  | "RATE_LIMITED"
  | "UNAVAILABLE";

export interface ProApiError {
  schemaVersion: typeof proContractSchemaVersion;
  ok: false;
  error: ProApiErrorCode;
  requestId: string;
}

const proApiErrorCodes: readonly ProApiErrorCode[] = [
  "INVALID_REQUEST",
  "UNAUTHENTICATED",
  "ENTITLEMENT_REQUIRED",
  "PRECONDITION_REQUIRED",
  "SYNC_CONFLICT",
  "QUOTA_EXCEEDED",
  "RATE_LIMITED",
  "UNAVAILABLE",
];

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

export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(
      value,
    )
  );
}

function isSafeTimestamp(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function isBase64Url(value: unknown, exactBytes?: number) {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    !/^[A-Za-z0-9_-]+$/u.test(value)
  ) {
    return false;
  }
  const remainder = value.length % 4;
  if (remainder === 1) return false;
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const lastValue = alphabet.indexOf(value.at(-1)!);
  if (
    lastValue < 0 ||
    (remainder === 2 && lastValue % 16 !== 0) ||
    (remainder === 3 && lastValue % 4 !== 0)
  ) {
    return false;
  }
  const decodedBytes = Math.floor((value.length * 3) / 4);
  return exactBytes === undefined
    ? decodedBytes >= 16 && decodedBytes <= workflowSyncMaximumCiphertextBytes
    : decodedBytes === exactBytes;
}

export function isProEntitlementSnapshot(
  value: unknown,
): value is ProEntitlementSnapshot {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      "schemaVersion",
      "accountId",
      "plan",
      "billingState",
      "features",
      "access",
      "limits",
      "revision",
      "issuedAt",
      "expiresAt",
    ]) ||
    value.schemaVersion !== proEntitlementSchemaVersion ||
    !isUuid(value.accountId) ||
    !["free", "pro", "team"].includes(String(value.plan)) ||
    !["none", "trialing", "active", "past_due", "canceled"].includes(
      String(value.billingState),
    ) ||
    !Array.isArray(value.features) ||
    value.features.some(
      (feature) =>
        feature !== workflowSyncFeature && feature !== automationApiFeature,
    ) ||
    new Set(value.features).size !== value.features.length ||
    !isRecord(value.access) ||
    !hasExactKeys(value.access, [
      "workflowSync",
      "workflowSyncEndsAt",
      "automationApi",
    ]) ||
    !["none", "read", "write"].includes(String(value.access.workflowSync)) ||
    !["none", "write"].includes(String(value.access.automationApi)) ||
    (value.access.workflowSyncEndsAt !== null &&
      !isSafeTimestamp(value.access.workflowSyncEndsAt)) ||
    !isRecord(value.limits) ||
    !hasExactKeys(value.limits, [
      "workflowSyncRecords",
      "workflowSyncBytes",
      "workflowSyncWritesPerHour",
      "automationApiKeys",
      "automationApiRunsPerHour",
    ]) ||
    !Number.isSafeInteger(value.revision) ||
    Number(value.revision) < 1 ||
    !isSafeTimestamp(value.issuedAt) ||
    !isSafeTimestamp(value.expiresAt) ||
    Number(value.expiresAt) <= Number(value.issuedAt) ||
    Number(value.expiresAt) - Number(value.issuedAt) >
      entitlementSnapshotMaximumLifetimeMs
  ) {
    return false;
  }

  const plan = value.plan as ProPlan;
  const billingState = value.billingState as BillingState;
  const hasSync = value.features.includes(workflowSyncFeature);
  const hasAutomation = value.features.includes(automationApiFeature);
  const access = value.access.workflowSync as WorkflowSyncEntitlementAccess;
  const accessEndsAt = value.access.workflowSyncEndsAt;
  const hasAccountPlan = plan === "pro" || plan === "team";
  const stateMatchesAccess =
    (access === "none" &&
      !hasSync &&
      accessEndsAt === null &&
      ((plan === "free" && billingState === "none") ||
        (hasAccountPlan && billingState === "canceled"))) ||
    (access === "write" &&
      hasSync &&
      accessEndsAt === null &&
      hasAccountPlan &&
      (billingState === "trialing" || billingState === "active")) ||
    (access === "read" &&
      hasSync &&
      typeof accessEndsAt === "number" &&
      accessEndsAt > Number(value.issuedAt) &&
      hasAccountPlan &&
      (billingState === "past_due" || billingState === "canceled"));
  const limits = value.limits;
  const automationAccess = value.access.automationApi;
  const automationMatchesAccess =
    (access === "write" &&
      automationAccess === "write" &&
      hasAutomation &&
      hasAccountPlan) ||
    (access !== "write" && automationAccess === "none" && !hasAutomation);
  return (
    stateMatchesAccess &&
    automationMatchesAccess &&
    Number(limits.workflowSyncRecords) ===
      (access === "none" ? 0 : workflowSyncMaximumRecords) &&
    Number(limits.workflowSyncBytes) ===
      (access === "none" ? 0 : workflowSyncMaximumAccountBytes) &&
    Number(limits.workflowSyncWritesPerHour) ===
      (access === "write" ? workflowSyncMaximumWritesPerHour : 0) &&
    Number(limits.automationApiKeys) ===
      (automationAccess === "write" ? automationApiMaximumKeys : 0) &&
    Number(limits.automationApiRunsPerHour) ===
      (automationAccess === "write"
        ? plan === "team"
          ? automationApiTeamRunsPerHour
          : automationApiProRunsPerHour
        : 0)
  );
}

export function getWorkflowSyncAccess(
  snapshot: ProEntitlementSnapshot,
  now = Date.now(),
) {
  if (
    !isProEntitlementSnapshot(snapshot) ||
    now < snapshot.issuedAt ||
    now >= snapshot.expiresAt ||
    !snapshot.features.includes(workflowSyncFeature) ||
    snapshot.access.workflowSync === "none" ||
    (snapshot.access.workflowSyncEndsAt !== null &&
      now >= snapshot.access.workflowSyncEndsAt)
  ) {
    return { read: false, write: false } as const;
  }
  return {
    read: true,
    write: snapshot.access.workflowSync === "write",
  } as const;
}

export function getAutomationApiAccess(
  snapshot: ProEntitlementSnapshot,
  now = Date.now(),
) {
  const valid =
    isProEntitlementSnapshot(snapshot) &&
    now >= snapshot.issuedAt &&
    now < snapshot.expiresAt &&
    snapshot.features.includes(automationApiFeature) &&
    snapshot.access.automationApi === "write";
  return {
    write: valid,
    maximumKeys: valid ? snapshot.limits.automationApiKeys : 0,
    runsPerHour: valid ? snapshot.limits.automationApiRunsPerHour : 0,
  } as const;
}

export function getTeamSpaceAccess(
  snapshot: ProEntitlementSnapshot,
  now = Date.now(),
) {
  const sync = getWorkflowSyncAccess(snapshot, now);
  const eligible =
    isProEntitlementSnapshot(snapshot) && snapshot.plan === "team" && sync.read;
  return {
    read: eligible,
    write: eligible && sync.write,
  } as const;
}

export function isEncryptedWorkflowSyncEnvelope(
  value: unknown,
): value is EncryptedWorkflowSyncEnvelope {
  return (
    isRecord(value) &&
    hasExactKeys(value, [
      "schemaVersion",
      "kind",
      "resourceId",
      "ownerId",
      "keyVersion",
      "contentVersion",
      "algorithm",
      "iv",
      "ciphertext",
      "updatedAt",
      "deviceId",
    ]) &&
    value.schemaVersion === proContractSchemaVersion &&
    value.kind === "encrypted-workflow" &&
    isUuid(value.resourceId) &&
    isUuid(value.ownerId) &&
    Number.isSafeInteger(value.keyVersion) &&
    Number(value.keyVersion) >= 1 &&
    Number(value.keyVersion) <= 255 &&
    value.contentVersion === workflowSyncContentVersion &&
    value.algorithm === workflowSyncAlgorithm &&
    isBase64Url(value.iv, 12) &&
    isBase64Url(value.ciphertext) &&
    isSafeTimestamp(value.updatedAt) &&
    isUuid(value.deviceId)
  );
}

export function isWorkflowSyncTombstone(
  value: unknown,
): value is WorkflowSyncTombstone {
  return (
    isRecord(value) &&
    hasExactKeys(value, [
      "schemaVersion",
      "kind",
      "resourceId",
      "ownerId",
      "deletedAt",
      "deviceId",
    ]) &&
    value.schemaVersion === proContractSchemaVersion &&
    value.kind === "workflow-tombstone" &&
    isUuid(value.resourceId) &&
    isUuid(value.ownerId) &&
    isSafeTimestamp(value.deletedAt) &&
    isUuid(value.deviceId)
  );
}

export function isWorkflowSyncItem(value: unknown): value is WorkflowSyncItem {
  return (
    isEncryptedWorkflowSyncEnvelope(value) || isWorkflowSyncTombstone(value)
  );
}

export function isStrongWorkflowEtag(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 128 &&
    /^"[A-Za-z0-9._:-]+"$/u.test(value)
  );
}

export function isWorkflowSyncRecord(
  value: unknown,
): value is WorkflowSyncRecord {
  return (
    isRecord(value) &&
    hasExactKeys(value, ["schemaVersion", "etag", "item"]) &&
    value.schemaVersion === proContractSchemaVersion &&
    isStrongWorkflowEtag(value.etag) &&
    isWorkflowSyncItem(value.item)
  );
}

export function isWorkflowSyncListResponse(
  value: unknown,
): value is WorkflowSyncListResponse {
  return (
    isRecord(value) &&
    hasExactKeys(value, ["schemaVersion", "records", "cursor", "serverTime"]) &&
    value.schemaVersion === proContractSchemaVersion &&
    Array.isArray(value.records) &&
    value.records.length <= workflowSyncMaximumRecords &&
    value.records.every(isWorkflowSyncRecord) &&
    (value.cursor === null ||
      (typeof value.cursor === "string" &&
        value.cursor.length <= 256 &&
        /^[A-Za-z0-9_-]+$/u.test(value.cursor))) &&
    isSafeTimestamp(value.serverTime)
  );
}

export function isProApiError(value: unknown): value is ProApiError {
  return (
    isRecord(value) &&
    hasExactKeys(value, ["schemaVersion", "ok", "error", "requestId"]) &&
    value.schemaVersion === proContractSchemaVersion &&
    value.ok === false &&
    proApiErrorCodes.includes(value.error as ProApiErrorCode) &&
    isUuid(value.requestId)
  );
}

export function createWorkflowSyncTombstone({
  resourceId,
  ownerId,
  deviceId,
  deletedAt = Date.now(),
}: {
  resourceId: string;
  ownerId: string;
  deviceId: string;
  deletedAt?: number;
}): WorkflowSyncTombstone | null {
  const tombstone = {
    schemaVersion: proContractSchemaVersion,
    kind: "workflow-tombstone",
    resourceId,
    ownerId,
    deletedAt,
    deviceId,
  } as const;
  return isWorkflowSyncTombstone(tombstone) ? tombstone : null;
}
