import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthServerConfig } from "@/lib/auth/config";
import {
  deleteAccountConfirmation,
  resetSyncKeyConfirmation,
} from "@/lib/account-lifecycle/contracts";
import { MemoryAccountLifecycleRepository } from "@/lib/account-lifecycle/repository";

const mockedRuntime = vi.hoisted(() => ({ value: null as unknown }));

vi.mock("@/lib/account-lifecycle/runtime", () => ({
  getAccountLifecycleRuntime: () => mockedRuntime.value,
}));

import { POST as deleteAccountRoute } from "@/app/api/account/delete/route";
import { POST as runAccountDeletionsRoute } from "@/app/api/internal/account-deletions/run/route";
import { POST as resetSyncKeyRoute } from "@/app/api/account/sync-key/route";

const baseUrl = "https://tools.example";
const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";
const requestId = "00000000-0000-4000-8000-000000000003";

function runtime(createdAt = Date.now() - 1_000) {
  const repository = new MemoryAccountLifecycleRepository();
  repository.accounts.add(accountId);
  repository.syncAccounts.add(accountId);
  return {
    auth: {
      api: {
        getSession: async () => ({
          session: {
            id: sessionId,
            authenticationMethod: "email-magic-link",
            createdAt: new Date(createdAt),
            expiresAt: new Date(Date.now() + 60_000),
          },
          user: { id: accountId },
        }),
      },
    },
    authConfig: { baseUrl } as AuthServerConfig,
    lifecycleConfig: {
      deletionSecret: "d".repeat(32),
      deploymentRegion: "global" as const,
    },
    deletionWorkerConfig: {
      deploymentRegion: "global" as const,
      workerSecret: "w".repeat(32),
      ledgerUrl: "https://ledger.example/v1/deletions",
      ledgerToken: "t".repeat(32),
    },
    deletionLedger: { deliver: vi.fn(async () => undefined) },
    repository,
    billingCleanup: null,
  };
}

function request(path: string, confirmation: string, origin = baseUrl) {
  return new Request(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      Origin: origin,
      "Sec-Fetch-Site": "same-origin",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ schemaVersion: 1, requestId, confirmation }),
  });
}

describe("account lifecycle routes", () => {
  beforeEach(() => {
    mockedRuntime.value = runtime();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("resets sync state with no-store responses and rejects cross-site calls", async () => {
    const rejected = await resetSyncKeyRoute(
      request(
        "/api/account/sync-key",
        resetSyncKeyConfirmation.en,
        "https://evil.example",
      ),
    );
    expect(rejected.status).toBe(400);
    const accepted = await resetSyncKeyRoute(
      request("/api/account/sync-key", resetSyncKeyConfirmation.en),
    );
    expect(accepted.status).toBe(202);
    expect(accepted.headers.get("cache-control")).toContain("no-store");
    expect(await accepted.json()).toMatchObject({
      ok: true,
      operation: "reset-sync-key",
      reference: requestId,
    });
  });

  it("requires a fresh session before deleting the account", async () => {
    mockedRuntime.value = runtime(Date.now() - 11 * 60 * 1_000);
    const response = await deleteAccountRoute(
      request("/api/account/delete", deleteAccountConfirmation.en),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      ok: false,
      error: "REAUTHENTICATION_REQUIRED",
    });
  });

  it("deletes a fresh account without returning identity or provider data", async () => {
    const current = runtime();
    mockedRuntime.value = current;
    const response = await deleteAccountRoute(
      request("/api/account/delete", deleteAccountConfirmation.en),
    );
    expect(response.status).toBe(202);
    const body = await response.text();
    expect(body).toContain('"operation":"delete-account"');
    expect(body).not.toContain(accountId);
    expect(body).not.toContain("accountHash");
    expect(current.repository.accounts.has(accountId)).toBe(false);
    expect(current.repository.deletionJobs.has(requestId)).toBe(true);
  });

  it("protects the regional cleanup runner and returns aggregate counts only", async () => {
    const current = runtime();
    mockedRuntime.value = current;
    await deleteAccountRoute(
      request("/api/account/delete", deleteAccountConfirmation.en),
    );
    const rejected = await runAccountDeletionsRoute(
      new Request(`${baseUrl}/api/internal/account-deletions/run`, {
        method: "POST",
        headers: { Authorization: "Bearer wrong" },
      }),
    );
    expect(rejected.status).toBe(401);
    const accepted = await runAccountDeletionsRoute(
      new Request(`${baseUrl}/api/internal/account-deletions/run`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${current.deletionWorkerConfig.workerSecret}`,
        },
      }),
    );
    expect(accepted.status).toBe(200);
    expect(accepted.headers.get("cache-control")).toContain("no-store");
    expect(await accepted.json()).toEqual({
      ok: true,
      processed: 1,
      completed: 1,
      retried: 0,
      overdue: 0,
    });
    expect(current.repository.deletionJobs.size).toBe(0);
    expect(current.deletionLedger.deliver).toHaveBeenCalledTimes(1);
  });

  it("applies the internal allowlist before worker authorization", async () => {
    vi.stubEnv("IT_TOOLS_CLIENT_IP_HEADER", "x-real-ip");
    vi.stubEnv("IT_TOOLS_INTERNAL_ALLOWED_CIDRS", "203.0.113.0/24");
    const response = await runAccountDeletionsRoute(
      new Request(`${baseUrl}/api/internal/account-deletions/run`, {
        method: "POST",
        headers: {
          Authorization: "Bearer wrong",
          "x-real-ip": "198.51.100.9",
        },
      }),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ ok: false, error: "FORBIDDEN" });
  });
});
