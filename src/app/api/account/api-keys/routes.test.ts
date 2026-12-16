import { beforeEach, describe, expect, it, vi } from "vitest";

import { syncTestEntitlement } from "@/lib/workflow-sync/test-fixtures";
import { createAutomationApiToken } from "@/lib/automation-api/contracts";
import { MemoryAutomationApiRepository } from "@/lib/automation-api/repository";

const mockedRuntime = vi.hoisted(() => ({ value: null as unknown }));

vi.mock("@/lib/automation-api/runtime", () => ({
  getAutomationApiRuntime: () => mockedRuntime.value,
}));

import {
  GET as listKeysRoute,
  POST as createKeyRoute,
} from "@/app/api/account/api-keys/route";
import { DELETE as revokeKeyRoute } from "@/app/api/account/api-keys/[keyId]/route";
import { POST as runJsonRoute } from "@/app/api/v1/tools/json-formatter/route";

const baseUrl = "https://tools.example";
const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";
const requestId = "00000000-0000-4000-8000-000000000003";
const keyId = "00000000-0000-4000-8000-000000000004";
const secret = "A".repeat(43);

function runtime() {
  const now = Date.now();
  return {
    auth: {
      api: {
        getSession: async () => ({
          session: {
            id: sessionId,
            authenticationMethod: "email-magic-link",
            createdAt: new Date(now - 1_000),
            expiresAt: new Date(now + 60_000),
          },
          user: { id: accountId },
        }),
      },
    },
    authConfig: { baseUrl },
    config: {
      deploymentRegion: "global" as const,
      hmacKeyring: {
        current: "regional-automation-secret-value-123456",
        previous: null,
      },
    },
    repository: new MemoryAutomationApiRepository(),
    entitlements: {
      readEntitlement: async () => syncTestEntitlement("write", Date.now()),
    },
  };
}

function managementRequest(path: string, body: object, method = "POST") {
  const init: RequestInit = {
    method,
    headers: {
      Origin: baseUrl,
      "Sec-Fetch-Site": "same-origin",
      "Content-Type": "application/json",
    },
  };
  if (method !== "GET" && method !== "HEAD") {
    init.body = JSON.stringify(body);
  }
  return new Request(`${baseUrl}${path}`, init);
}

describe("automation API routes", () => {
  beforeEach(() => {
    mockedRuntime.value = runtime();
  });

  it("creates, lists, executes, and revokes a regional API key", async () => {
    const created = await createKeyRoute(
      managementRequest("/api/account/api-keys", {
        schemaVersion: 1,
        requestId,
        keyId,
        name: "CI",
        secret,
      }),
    );
    expect(created.status).toBe(201);
    expect(created.headers.get("cache-control")).toContain("no-store");
    expect(await created.json()).toMatchObject({ ok: true });

    const listed = await listKeysRoute(
      new Request(`${baseUrl}/api/account/api-keys`),
    );
    expect(listed.status).toBe(200);
    const listedBody = await listed.text();
    expect(listedBody).toContain("itt_v1_00000000");
    expect(listedBody).not.toContain(secret);

    const executed = await runJsonRoute(
      new Request(`${baseUrl}/api/v1/tools/json-formatter`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${createAutomationApiToken(keyId, secret)}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000005",
          operation: "minify",
          input: '{ "ok": true }',
        }),
      }),
    );
    expect(executed.status).toBe(200);
    expect(await executed.json()).toMatchObject({
      ok: true,
      result: { output: '{"ok":true}' },
    });

    const revoked = await revokeKeyRoute(
      managementRequest(
        `/api/account/api-keys/${keyId}`,
        {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000006",
        },
        "DELETE",
      ),
      { params: Promise.resolve({ keyId }) },
    );
    expect(revoked.status).toBe(202);
    const rejected = await runJsonRoute(
      new Request(`${baseUrl}/api/v1/tools/json-formatter`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${createAutomationApiToken(keyId, secret)}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000007",
          operation: "validate",
          input: "{}",
        }),
      }),
    );
    expect(rejected.status).toBe(401);
  });

  it("rejects cross-site key management and malformed bearer requests", async () => {
    const crossSite = managementRequest("/api/account/api-keys", {
      schemaVersion: 1,
      requestId,
      keyId,
      name: "CI",
      secret,
    });
    crossSite.headers.set("Origin", "https://evil.example");
    expect((await createKeyRoute(crossSite)).status).toBe(400);
    const invalid = await runJsonRoute(
      new Request(`${baseUrl}/api/v1/tools/json-formatter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schemaVersion: 1,
          requestId,
          operation: "format",
          input: "{}",
        }),
      }),
    );
    expect(invalid.status).toBe(401);
    expect(invalid.headers.get("cache-control")).toContain("no-store");
  });

  it("returns a bounded Retry-After when the regional key quota is full", async () => {
    const state = runtime();
    mockedRuntime.value = state;
    await createKeyRoute(
      managementRequest("/api/account/api-keys", {
        schemaVersion: 1,
        requestId,
        keyId,
        name: "CI",
        secret,
      }),
    );
    const now = Date.now();
    for (let index = 0; index < 60; index += 1) {
      state.repository.runEvents.push({ keyId, accountId, occurredAt: now });
    }
    const limited = await runJsonRoute(
      new Request(`${baseUrl}/api/v1/tools/json-formatter`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${createAutomationApiToken(keyId, secret)}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000008",
          operation: "format",
          input: "{}",
        }),
      }),
    );
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(limited.headers.get("cache-control")).toContain("no-store");
  });
});
