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
        hmacSecret,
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
        hmacSecret,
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
        hmacSecret,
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
      hmacSecret,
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
        hmacSecret,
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
      hmacSecret,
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
      hmacSecret,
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

  it("returns sanitized execution errors and revokes keys immediately", async () => {
    const repository = new MemoryAutomationApiRepository();
    await createAutomationApiKey({
      session: session(),
      request: creationRequest(),
      repository,
      entitlements,
      hmacSecret,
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
      hmacSecret,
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
        hmacSecret,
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
        hmacSecret,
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
      hmacSecret,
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
        hmacSecret,
        now,
      }),
    ).resolves.toMatchObject({ ok: false, error: "INVALID_REQUEST" });
    expect(repository.runEvents).toHaveLength(0);
  });
});
