import { describe, expect, it } from "vitest";

import type { AuthServerConfig } from "@/lib/auth/config";
import {
  hasTrustedBillingOrigin,
  readBillingAccountId,
  readBillingJsonBody,
} from "./http";
import { billingRequestMaximumBytes } from "./service";

const config = {
  baseUrl: "https://tools.example",
  trustedOrigins: ["https://tools.example"],
} as unknown as AuthServerConfig;

describe("billing HTTP boundary", () => {
  it("requires JSON within the UTF-8 byte limit", async () => {
    await expect(
      readBillingJsonBody(
        new Request("https://tools.example/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ok: true }),
        }),
      ),
    ).resolves.toEqual({ ok: true });
    await expect(
      readBillingJsonBody(
        new Request("https://tools.example/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: "{}",
        }),
      ),
    ).resolves.toBeNull();
    await expect(
      readBillingJsonBody(
        new Request("https://tools.example/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: `"${"界".repeat(billingRequestMaximumBytes)}"`,
        }),
      ),
    ).resolves.toBeNull();
  });

  it("accepts only configured same-origin browser writes", () => {
    expect(
      hasTrustedBillingOrigin(
        new Request("https://tools.example/api/billing/checkout", {
          headers: {
            Origin: "https://tools.example",
            "Sec-Fetch-Site": "same-origin",
          },
        }),
        config,
      ),
    ).toBe(true);
    expect(
      hasTrustedBillingOrigin(
        new Request("https://tools.example/api/billing/checkout", {
          headers: { Origin: "https://attacker.example" },
        }),
        config,
      ),
    ).toBe(false);
  });

  it("projects only an active internal account ID from the provider session", async () => {
    const accountId = "00000000-0000-4000-8000-000000000001";
    const sessionId = "00000000-0000-4000-8000-000000000002";
    await expect(
      readBillingAccountId(
        {
          api: {
            getSession: async () => ({
              session: {
                id: sessionId,
                authenticationMethod: "email-magic-link",
                createdAt: new Date(1_000),
                expiresAt: new Date(20_000),
                token: "must-not-return",
              },
              user: { id: accountId, email: "private@example.com" },
            }),
          },
        },
        new Headers(),
        2_000,
      ),
    ).resolves.toBe(accountId);
    await expect(
      readBillingAccountId(
        {
          api: {
            getSession: async () => ({
              session: {
                id: sessionId,
                authenticationMethod: "email-magic-link",
                createdAt: new Date(5_000),
                expiresAt: new Date(20_000),
              },
              user: { id: accountId },
            }),
          },
        },
        new Headers(),
        2_000,
      ),
    ).resolves.toBeNull();
  });
});
