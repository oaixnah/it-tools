import {
  entitlementSnapshotMaximumLifetimeMs,
  getWorkflowSyncAccess,
  isProEntitlementSnapshot,
  isUuid,
  proEntitlementSchemaVersion,
  type ProEntitlementSnapshot,
} from "./contracts";

export const accountSessionSchemaVersion = 1 as const;
export const accountSessionMaximumLifetimeMs = 30 * 24 * 60 * 60 * 1000;
export const accountSessionFreshAuthenticationMs = 10 * 60 * 1000;

export type AccountAuthenticationMethod =
  "email-magic-link" | "github-oauth" | "passkey";

export interface AccountSessionSnapshot {
  schemaVersion: typeof accountSessionSchemaVersion;
  sessionId: string;
  accountId: string;
  authenticationMethod: AccountAuthenticationMethod;
  createdAt: number;
  lastVerifiedAt: number;
  expiresAt: number;
}

export interface AccountSessionAdapter {
  readSession(headers: Headers): Promise<unknown>;
  revokeSession(sessionId: string): Promise<boolean>;
}

export interface ProEntitlementAdapter {
  readEntitlement(accountId: string): Promise<unknown>;
}

export type AccountAccessResolution =
  | {
      ok: true;
      authenticated: false;
      workflowSync: { read: false; write: false };
    }
  | {
      ok: true;
      authenticated: true;
      session: AccountSessionSnapshot;
      entitlement: ProEntitlementSnapshot;
      workflowSync: { read: boolean; write: boolean };
    }
  | {
      ok: false;
      error: "INVALID_SESSION" | "INVALID_ENTITLEMENT" | "ACCOUNT_MISMATCH";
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

export function isAccountSessionSnapshot(
  value: unknown,
): value is AccountSessionSnapshot {
  return (
    isRecord(value) &&
    hasExactKeys(value, [
      "schemaVersion",
      "sessionId",
      "accountId",
      "authenticationMethod",
      "createdAt",
      "lastVerifiedAt",
      "expiresAt",
    ]) &&
    value.schemaVersion === accountSessionSchemaVersion &&
    isUuid(value.sessionId) &&
    isUuid(value.accountId) &&
    ["email-magic-link", "github-oauth", "passkey"].includes(
      String(value.authenticationMethod),
    ) &&
    isSafeTimestamp(value.createdAt) &&
    isSafeTimestamp(value.lastVerifiedAt) &&
    isSafeTimestamp(value.expiresAt) &&
    Number(value.lastVerifiedAt) >= Number(value.createdAt) &&
    Number(value.lastVerifiedAt) < Number(value.expiresAt) &&
    Number(value.expiresAt) > Number(value.createdAt) &&
    Number(value.expiresAt) - Number(value.createdAt) <=
      accountSessionMaximumLifetimeMs
  );
}

export function isActiveAccountSession(
  value: unknown,
  now = Date.now(),
): value is AccountSessionSnapshot {
  return (
    isAccountSessionSnapshot(value) &&
    now >= value.lastVerifiedAt &&
    now < value.expiresAt
  );
}

export function isFreshAccountSession(
  value: unknown,
  now = Date.now(),
): value is AccountSessionSnapshot {
  return (
    isActiveAccountSession(value, now) &&
    now - value.lastVerifiedAt <= accountSessionFreshAuthenticationMs
  );
}

export function resolveAccountAccess(
  sessionValue: unknown,
  entitlementValue: unknown,
  now = Date.now(),
): AccountAccessResolution {
  if (sessionValue === null && entitlementValue === null) {
    return {
      ok: true,
      authenticated: false,
      workflowSync: { read: false, write: false },
    };
  }
  if (!isActiveAccountSession(sessionValue, now)) {
    return { ok: false, error: "INVALID_SESSION" };
  }
  if (!isProEntitlementSnapshot(entitlementValue)) {
    return { ok: false, error: "INVALID_ENTITLEMENT" };
  }
  if (sessionValue.accountId !== entitlementValue.accountId) {
    return { ok: false, error: "ACCOUNT_MISMATCH" };
  }
  return {
    ok: true,
    authenticated: true,
    session: sessionValue,
    entitlement: entitlementValue,
    workflowSync: getWorkflowSyncAccess(entitlementValue, now),
  };
}

export function createFreeEntitlementSnapshot(
  accountId: string,
  now = Date.now(),
): ProEntitlementSnapshot | null {
  const snapshot: ProEntitlementSnapshot = {
    schemaVersion: proEntitlementSchemaVersion,
    accountId,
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
    revision: 1,
    issuedAt: now,
    expiresAt: now + entitlementSnapshotMaximumLifetimeMs,
  };
  return isUuid(accountId) && isProEntitlementSnapshot(snapshot)
    ? snapshot
    : null;
}
