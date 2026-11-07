import { describe, expect, it } from "vitest";

import { createFreeEntitlementSnapshot } from "@/lib/pro/account-session";
import {
  resolveAccountApiAccess,
  resolveAccountSessions,
  sanitizeAccountDevices,
} from "./account-api";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";

function providerSession(overrides: Record<string, unknown> = {}) {
  return {
    session: {
      id: sessionId,
      authenticationMethod: "email-magic-link",
      createdAt: new Date(1_000),
      expiresAt: new Date(20_000),
      ...overrides,
    },
    user: { id: accountId, email: "must-not-leak@example.com" },
  };
}

const availability = {
  available: true,
  deploymentRegion: "global" as const,
  methods: { emailMagicLink: true, github: true },
};

describe("account API projection", () => {
  it("returns a provider-neutral session and free entitlement without identity data", async () => {
    const response = await resolveAccountApiAccess({
      auth: {
        async readSession() {
          return providerSession();
        },
        async listSessions() {
          return [];
        },
      },
      entitlements: {
        async readEntitlement(id, now) {
          return createFreeEntitlementSnapshot(id, now);
        },
      },
      availability,
      billing: { checkout: true, portal: true },
      accountLifecycle: { resetSyncKey: true, deleteAccount: true },
      lifecycle: { readSyncKeyVersion: async () => 7 },
      headers: new Headers(),
      now: 2_000,
    });
    expect(response).toMatchObject({
      ok: true,
      authenticated: true,
      session: { sessionId, accountId },
      entitlement: { plan: "free" },
      billing: { checkout: true, portal: true },
      accountLifecycle: {
        resetSyncKey: true,
        deleteAccount: true,
        syncKeyVersion: 7,
      },
    });
    expect(JSON.stringify(response)).not.toContain("must-not-leak");
    expect(JSON.stringify(response)).not.toContain("token");
  });

  it("returns a stable unauthenticated state and fails closed on malformed sessions", async () => {
    const base = {
      listSessions: async () => [],
    };
    expect(
      await resolveAccountApiAccess({
        auth: { ...base, readSession: async () => null },
        entitlements: { readEntitlement: async () => null },
        availability,
        headers: new Headers(),
        now: 2_000,
      }),
    ).toMatchObject({ ok: true, authenticated: false });
    expect(
      await resolveAccountApiAccess({
        auth: {
          ...base,
          readSession: async () =>
            providerSession({ authenticationMethod: "password" }),
        },
        entitlements: { readEntitlement: async () => null },
        availability,
        headers: new Headers(),
        now: 2_000,
      }),
    ).toEqual({ ok: false, code: "INVALID_SESSION" });
  });

  it("sanitizes devices and never returns session tokens, IPs, or raw user agents", async () => {
    const sessions = [
      {
        id: sessionId,
        token: "browser-secret",
        ipAddress: "203.0.113.2",
        authenticationMethod: "email-magic-link",
        createdAt: new Date(1_000),
        expiresAt: new Date(20_000),
        userAgent: "Mozilla/5.0 (Macintosh) Chrome/120.0",
      },
    ];
    expect(sanitizeAccountDevices(sessions, sessionId, 2_000)).toEqual([
      {
        sessionId,
        authenticationMethod: "email-magic-link",
        current: true,
        createdAt: 1_000,
        expiresAt: 20_000,
        deviceLabel: "Chrome · macOS",
      },
    ]);
    const response = await resolveAccountSessions({
      auth: {
        readSession: async () => providerSession(),
        listSessions: async () => sessions,
      },
      headers: new Headers(),
      now: 2_000,
    });
    expect(JSON.stringify(response)).not.toMatch(
      /browser-secret|203\.0\.113|Mozilla/u,
    );
  });
});
