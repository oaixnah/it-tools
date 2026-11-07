import { describe, expect, it } from "vitest";

import type { AuthServerConfig } from "@/lib/auth/config";
import {
  hasTrustedWorkflowSyncOrigin,
  readWorkflowSyncAccountId,
  readWorkflowSyncIdempotencyKey,
  readWorkflowSyncJsonBody,
} from "./http";
import { workflowSyncRequestMaximumBytes } from "./service";
import { syncTestAccountId, syncTestRequestId } from "./test-fixtures";

const config = {
  baseUrl: "https://tools.example",
  trustedOrigins: ["https://tools.example"],
} as unknown as AuthServerConfig;

describe("workflow sync HTTP boundary", () => {
  it("requires exact JSON content within the ciphertext-aware byte limit", async () => {
    await expect(
      readWorkflowSyncJsonBody(
        new Request("https://tools.example/api/sync/workflows/id", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ok: true }),
        }),
      ),
    ).resolves.toEqual({ ok: true });
    await expect(
      readWorkflowSyncJsonBody(
        new Request("https://tools.example/api/sync/workflows/id", {
          method: "PUT",
          headers: { "Content-Type": "text/plain" },
          body: "{}",
        }),
      ),
    ).resolves.toBeNull();
    await expect(
      readWorkflowSyncJsonBody(
        new Request("https://tools.example/api/sync/workflows/id", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: `"${"界".repeat(workflowSyncRequestMaximumBytes)}"`,
        }),
      ),
    ).resolves.toBeNull();
  });

  it("accepts only same-origin browser writes and UUID idempotency keys", () => {
    expect(
      hasTrustedWorkflowSyncOrigin(
        new Request("https://tools.example/api/sync/workflows/id", {
          headers: {
            Origin: "https://tools.example",
            "Sec-Fetch-Site": "same-origin",
          },
        }),
        config,
      ),
    ).toBe(true);
    expect(
      hasTrustedWorkflowSyncOrigin(
        new Request("https://tools.example/api/sync/workflows/id", {
          headers: { Origin: "https://attacker.example" },
        }),
        config,
      ),
    ).toBe(false);
    expect(
      readWorkflowSyncIdempotencyKey(
        new Headers({ "Idempotency-Key": syncTestRequestId(300) }),
      ),
    ).toBe(syncTestRequestId(300));
    expect(
      readWorkflowSyncIdempotencyKey(
        new Headers({ "Idempotency-Key": "predictable" }),
      ),
    ).toBeNull();
  });

  it("returns only the active internal account UUID from the session", async () => {
    await expect(
      readWorkflowSyncAccountId(
        {
          api: {
            getSession: async () => ({
              session: {
                id: syncTestRequestId(301),
                authenticationMethod: "github-oauth",
                createdAt: new Date(1_000),
                expiresAt: new Date(20_000),
              },
              user: { id: syncTestAccountId, email: "private@example.com" },
            }),
          },
        },
        new Headers(),
        2_000,
      ),
    ).resolves.toBe(syncTestAccountId);
  });
});
