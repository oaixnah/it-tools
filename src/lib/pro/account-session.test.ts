import { describe, expect, it } from "vitest";

import {
  createFreeEntitlementSnapshot,
  isAccountSessionSnapshot,
  isActiveAccountSession,
  isFreshAccountSession,
  resolveAccountAccess,
} from "./account-session";
import {
  automationApiFeature,
  automationApiMaximumKeys,
  automationApiProRunsPerHour,
  proEntitlementSchemaVersion,
  workflowSyncFeature,
  workflowSyncMaximumAccountBytes,
  workflowSyncMaximumRecords,
  workflowSyncMaximumWritesPerHour,
} from "./contracts";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";

function session(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    sessionId,
    accountId,
    authenticationMethod: "email-magic-link",
    createdAt: 1_000,
    lastVerifiedAt: 2_000,
    expiresAt: 2_000_000,
    ...overrides,
  };
}

function entitlement(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: proEntitlementSchemaVersion,
    accountId,
    plan: "pro",
    billingState: "active",
    features: [workflowSyncFeature, automationApiFeature],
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
    issuedAt: 2_000,
    expiresAt: 902_000,
    ...overrides,
  };
}

describe("provider-neutral account session contract", () => {
  it.each(["email-magic-link", "github-oauth", "passkey"])(
    "accepts the launch authentication method %s without identity data",
    (authenticationMethod) => {
      expect(isAccountSessionSnapshot(session({ authenticationMethod }))).toBe(
        true,
      );
    },
  );

  it("rejects tokens, email, extra fields, invalid ordering, and excessive lifetime", () => {
    expect(isAccountSessionSnapshot({ ...session(), token: "secret" })).toBe(
      false,
    );
    expect(
      isAccountSessionSnapshot({ ...session(), email: "user@example.com" }),
    ).toBe(false);
    expect(isAccountSessionSnapshot(session({ lastVerifiedAt: 999 }))).toBe(
      false,
    );
    expect(
      isAccountSessionSnapshot(
        session({ expiresAt: 31 * 24 * 60 * 60 * 1000 }),
      ),
    ).toBe(false);
  });

  it("distinguishes active and recently reauthenticated sessions", () => {
    expect(isActiveAccountSession(session(), 3_000)).toBe(true);
    expect(isFreshAccountSession(session(), 3_000)).toBe(true);
    expect(isFreshAccountSession(session(), 700_001)).toBe(false);
    expect(isActiveAccountSession(session(), 2_000_000)).toBe(false);
  });

  it("resolves access only when active session and entitlement accounts match", () => {
    expect(resolveAccountAccess(null, null, 3_000)).toEqual({
      ok: true,
      authenticated: false,
      workflowSync: { read: false, write: false },
    });
    expect(resolveAccountAccess(session(), entitlement(), 3_000)).toMatchObject(
      {
        ok: true,
        authenticated: true,
        workflowSync: { read: true, write: true },
      },
    );
    expect(
      resolveAccountAccess(
        session(),
        entitlement({
          accountId: "00000000-0000-4000-8000-000000000099",
        }),
        3_000,
      ),
    ).toEqual({ ok: false, error: "ACCOUNT_MISMATCH" });
    expect(resolveAccountAccess(session(), null, 3_000)).toEqual({
      ok: false,
      error: "INVALID_ENTITLEMENT",
    });
  });

  it("creates an exact free snapshot for a signed-in non-subscriber", () => {
    expect(createFreeEntitlementSnapshot(accountId, 4_000)).toEqual({
      schemaVersion: 3,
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
      issuedAt: 4_000,
      expiresAt: 904_000,
    });
    expect(createFreeEntitlementSnapshot("provider-user-id", 4_000)).toBeNull();
  });
});
