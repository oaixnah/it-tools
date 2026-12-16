import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthServerConfig } from "@/lib/auth/config";
import { MemoryWorkflowSyncRepository } from "@/lib/workflow-sync/repository";
import {
  syncTestAccountId,
  syncTestEntitlement,
  syncTestEnvelope,
  syncTestRequestId,
} from "@/lib/workflow-sync/test-fixtures";

const mockedRuntime = vi.hoisted(() => ({ value: null as unknown }));

vi.mock("@/lib/workflow-sync/runtime", () => ({
  getWorkflowSyncRuntime: () => mockedRuntime.value,
}));

import { DELETE, PUT } from "@/app/api/sync/workflows/[resourceId]/route";
import { GET } from "@/app/api/sync/workflows/route";

const baseUrl = "https://tools.example";
const now = Date.now();

function createRuntime() {
  const repository = new MemoryWorkflowSyncRepository();
  return {
    auth: {
      api: {
        getSession: async () => ({
          session: {
            id: syncTestRequestId(400),
            authenticationMethod: "email-magic-link",
            createdAt: new Date(now - 1_000),
            expiresAt: new Date(now + 60_000),
          },
          user: { id: syncTestAccountId },
        }),
      },
    },
    authConfig: {
      baseUrl,
      trustedOrigins: [baseUrl],
    } as unknown as AuthServerConfig,
    cursorSecret: "s".repeat(32),
    operationSecret: "s".repeat(32),
    repository,
    readSyncKeyVersion: async () => 1,
    readEntitlement: async () => syncTestEntitlement("write", now),
  };
}

function writeRequest(
  method: "PUT" | "DELETE",
  body: unknown,
  headers: Record<string, string>,
) {
  return new Request(
    `${baseUrl}/api/sync/workflows/${syncTestEnvelope().resourceId}`,
    {
      method,
      headers: {
        Origin: baseUrl,
        "Sec-Fetch-Site": "same-origin",
        "Content-Type": "application/json",
        "X-Workflow-Sync-Key-Version": "1",
        ...headers,
      },
      body: JSON.stringify(body),
    },
  );
}

const context = {
  params: Promise.resolve({ resourceId: syncTestEnvelope().resourceId }),
};

describe("workflow sync API routes", () => {
  beforeEach(() => {
    mockedRuntime.value = createRuntime();
  });

  it("returns strong ETags for create and idempotent replay", async () => {
    const headers = {
      "If-None-Match": "*",
      "Idempotency-Key": syncTestRequestId(401),
    };
    const created = await PUT(
      writeRequest("PUT", syncTestEnvelope(), headers),
      context,
    );
    expect(created.status).toBe(201);
    expect(created.headers.get("etag")).toBe('"revision:1"');
    expect(created.headers.get("cache-control")).toContain("no-store");

    const replayed = await PUT(
      writeRequest("PUT", syncTestEnvelope(), headers),
      context,
    );
    expect(replayed.status).toBe(201);
    expect(replayed.headers.get("idempotency-replayed")).toBe("true");
  });

  it("maps missing conditions and stale revisions without exposing payloads", async () => {
    const missing = await PUT(
      writeRequest("PUT", syncTestEnvelope(), {}),
      context,
    );
    expect(missing.status).toBe(428);
    expect(await missing.json()).toMatchObject({
      schemaVersion: 1,
      ok: false,
      error: "PRECONDITION_REQUIRED",
    });

    await PUT(
      writeRequest("PUT", syncTestEnvelope(), {
        "If-None-Match": "*",
        "Idempotency-Key": syncTestRequestId(402),
      }),
      context,
    );
    const conflict = await PUT(
      writeRequest("PUT", syncTestEnvelope({ updatedAt: 2_000 }), {
        "If-Match": '"revision:99"',
        "Idempotency-Key": syncTestRequestId(403),
      }),
      context,
    );
    expect(conflict.status).toBe(412);
    expect(conflict.headers.get("etag")).toBe('"revision:1"');
    const body = await conflict.text();
    expect(body).toContain("SYNC_CONFLICT");
    expect(body).not.toContain(syncTestEnvelope().ciphertext);
  });

  it("lists cursor deltas and rejects malformed query input", async () => {
    await PUT(
      writeRequest("PUT", syncTestEnvelope(), {
        "If-None-Match": "*",
        "Idempotency-Key": syncTestRequestId(404),
      }),
      context,
    );
    const response = await GET(
      new Request(`${baseUrl}/api/sync/workflows?limit=1`),
    );
    expect(response.status).toBe(200);
    const value = await response.json();
    expect(value.records).toHaveLength(1);
    expect(value.cursor).toMatch(/^[A-Za-z0-9_-]{32}$/u);

    const malformed = await GET(
      new Request(`${baseUrl}/api/sync/workflows?limit=01`),
    );
    expect(malformed.status).toBe(400);
  });

  it("requires an exact If-Match for deletion", async () => {
    const response = await DELETE(
      writeRequest("DELETE", syncTestEnvelope(), {
        "If-None-Match": "*",
        "Idempotency-Key": syncTestRequestId(405),
      }),
      context,
    );
    expect(response.status).toBe(400);
  });

  it("rejects an old device key version after a reset epoch changes", async () => {
    mockedRuntime.value = {
      ...createRuntime(),
      readSyncKeyVersion: async () => 2,
    };
    const response = await PUT(
      writeRequest("PUT", syncTestEnvelope(), {
        "If-None-Match": "*",
        "Idempotency-Key": syncTestRequestId(406),
      }),
      context,
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      ok: false,
      error: "INVALID_REQUEST",
    });
  });
});
