import { describe, expect, it } from "vitest";

import type { AccountSessionSnapshot } from "@/lib/pro/account-session";
import { syncTestEntitlement } from "@/lib/workflow-sync/test-fixtures";
import {
  createAutomationApiKeyHash,
  createAutomationApiKey,
  listAutomationApiKeys,
  revokeAutomationApiKey,
  runJsonAutomation,
} from "./service";
import {
  automationApiInputMaximumBytes,
  createAutomationApiToken,
} from "./contracts";
import { MemoryAutomationApiRepository } from "./repository";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";
const requestId = "00000000-0000-4000-8000-000000000003";
const keyId = "00000000-0000-4000-8000-000000000004";
const secret = "A".repeat(43);
const hmacSecret = "regional-automation-secret-value-123456";
const hmacKeyring = { current: hmacSecret, previous: null };
const now = 1_000_000;

function session(createdAt = now - 1_000): AccountSessionSnapshot {
  return {
    schemaVersion: 1,
    sessionId,
    accountId,
    authenticationMethod: "email-magic-link",
    createdAt,
    lastVerifiedAt: createdAt,
    expiresAt: now + 60_000,
  };
}

const entitlements = {
  readEntitlement: async () => syncTestEntitlement("write", now),
};

function creationRequest() {
  return {
    schemaVersion: 1 as const,
    requestId,
    keyId,
    name: "CI formatter",
    secret,
  };
}

describe("automation API service", () => {
  it("stores only a regional HMAC and lists safe key metadata", async () => {
    const repository = new MemoryAutomationApiRepository();
    await expect(
      createAutomationApiKey({
        session: session(),
        request: creationRequest(),
        repository,
        entitlements,
        hmacKeyring,
        now,
      }),
    ).resolves.toMatchObject({ ok: true, replayed: false });
    const token = createAutomationApiToken(keyId, secret)!;
    expect(repository.keys.get(keyId)?.keyHash).toBe(
      createAutomationApiKeyHash(hmacSecret, token),
    );
    expect(repository.keys.get(keyId)?.keyHash).not.toContain(secret);
    await expect(
      listAutomationApiKeys({
        session: session(),
        repository,
        entitlements,
        now,
      }),
    ).resolves.toMatchObject({
      ok: true,
      access: "write",
      keys: [{ id: keyId, name: "CI formatter" }],
    });
  });

  it("requires recent verification and a write entitlement to manage keys", async () => {
    const repository = new MemoryAutomationApiRepository();
    await expect(
      createAutomationApiKey({
        session: session(now - 11 * 60 * 1_000),
        request: creationRequest(),
        repository,
        entitlements,
        hmacKeyring,
        now,
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: "REAUTHENTICATION_REQUIRED",
    });
    await expect(
      createAutomationApiKey({
        session: session(),
        request: creationRequest(),
        repository,
        entitlements: {
          readEntitlement: async () => syncTestEntitlement("none", now),
        },
        hmacKeyring,
        now,
      }),
    ).resolves.toMatchObject({ ok: false, error: "ENTITLEMENT_REQUIRED" });
  });

  it("lets a recently verified account list and revoke keys after write access ends", async () => {
    const repository = new MemoryAutomationApiRepository();
    await createAutomationApiKey({
      session: session(),
      request: creationRequest(),
      repository,
      entitlements,
      hmacKeyring,
      now,
    });
    const inactiveEntitlements = {
      readEntitlement: async () => syncTestEntitlement("none", now),
    };
    await expect(
      listAutomationApiKeys({
        session: session(),
        repository,
        entitlements: inactiveEntitlements,
        now,
      }),
    ).resolves.toMatchObject({
      ok: true,
      access: "none",
      keys: [{ id: keyId }],
    });
    await expect(
      revokeAutomationApiKey({
        session: session(),
        keyId,
        request: {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000010",
        },
        repository,
        entitlements: inactiveEntitlements,
        hmacKeyring,
        now,
      }),
    ).resolves.toMatchObject({ ok: true });
  });

  it("runs deterministic JSON operations without persisting input or output", async () => {
    const repository = new MemoryAutomationApiRepository();
    await createAutomationApiKey({
      session: session(),
      request: creationRequest(),
      repository,
      entitlements,
      hmacKeyring,
      now,
    });
    const input = '{"private":"value","a":1}';
    const result = await runJsonAutomation({
      token: createAutomationApiToken(keyId, secret),
      request: {
        schemaVersion: 1,
        requestId: "00000000-0000-4000-8000-000000000005",
        operation: "format",
        input,
      },
      repository,
      entitlements,
      hmacKeyring,
      now,
    });
    expect(result).toMatchObject({
      ok: true,
      result: { output: '{\n  "private": "value",\n  "a": 1\n}' },
    });
    expect(
      JSON.stringify([...repository.runOperations.values()]),
    ).not.toContain(input);
    expect(JSON.stringify(repository.runEvents)).not.toContain("private");
  });

  it("keeps replays valid across rotation and upgrades a previous key hash", async () => {
    const repository = new MemoryAutomationApiRepository();
    const previous = "previous-regional-automation-secret-123456";
    const current = "current-regional-automation-secret-1234567";
    const previousKeyring = { current: previous, previous: null };
    const rotatedKeyring = { current, previous };
    await createAutomationApiKey({
      session: session(),
      request: creationRequest(),
      repository,
      entitlements,
      hmacKeyring: previousKeyring,
      now,
    });
    const token = createAutomationApiToken(keyId, secret)!;
    const request = {
      schemaVersion: 1 as const,
      requestId: "00000000-0000-4000-8000-000000000030",
      operation: "format" as const,
      input: '{"rotation":true}',
    };
    await expect(
      runJsonAutomation({
        token,
        request,
        repository,
        entitlements,
        hmacKeyring: previousKeyring,
        now,
      }),
    ).resolves.toMatchObject({ ok: true, replayed: false });
    await expect(
      runJsonAutomation({
        token,
        request,
        repository,
        entitlements,
        hmacKeyring: rotatedKeyring,
        now: now + 1,
      }),
    ).resolves.toMatchObject({ ok: true, replayed: true });
    expect(repository.keys.get(keyId)?.keyHash).toBe(
      createAutomationApiKeyHash(current, token),
    );
    await expect(
      runJsonAutomation({
        token,
        request: {
          ...request,
          requestId: "00000000-0000-4000-8000-000000000031",
        },
        repository,
        entitlements,
        hmacKeyring: { current, previous: null },
        now: now + 2,
      }),
    ).resolves.toMatchObject({ ok: true });
  });

  it("returns sanitized execution errors and revokes keys immediately", async () => {
    const repository = new MemoryAutomationApiRepository();
    await createAutomationApiKey({
      session: session(),
      request: creationRequest(),
      repository,
      entitlements,
      hmacKeyring,
      now,
    });
    const token = createAutomationApiToken(keyId, secret)!;
    const failed = await runJsonAutomation({
      token,
      request: {
        schemaVersion: 1,
        requestId: "00000000-0000-4000-8000-000000000006",
        operation: "format",
        input: '{"secret":"do-not-echo",}',
      },
      repository,
      entitlements,
      hmacKeyring,
      now,
    });
    expect(failed).toMatchObject({
      ok: false,
      error: "EXECUTION_FAILED",
      details: { code: "INVALID_INPUT" },
    });
    expect(JSON.stringify(failed)).not.toContain("do-not-echo");
    await expect(
      revokeAutomationApiKey({
        session: session(),
        keyId,
        request: {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000007",
        },
        repository,
        entitlements,
        hmacKeyring,
        now,
      }),
    ).resolves.toMatchObject({ ok: true });
    await expect(
      runJsonAutomation({
        token,
        request: {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000008",
          operation: "validate",
          input: "{}",
        },
        repository,
        entitlements,
        hmacKeyring,
        now,
      }),
    ).resolves.toMatchObject({ ok: false, error: "UNAUTHENTICATED" });
  });

  it("rejects oversized direct service input before consuming quota", async () => {
    const repository = new MemoryAutomationApiRepository();
    await createAutomationApiKey({
      session: session(),
      request: creationRequest(),
      repository,
      entitlements,
      hmacKeyring,
      now,
    });
    await expect(
      runJsonAutomation({
        token: createAutomationApiToken(keyId, secret),
        request: {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000009",
          operation: "format",
          input: "a".repeat(automationApiInputMaximumBytes + 1),
        },
        repository,
        entitlements,
        hmacKeyring,
        now,
      }),
    ).resolves.toMatchObject({ ok: false, error: "INVALID_REQUEST" });
    expect(repository.runEvents).toHaveLength(0);
  });
});
