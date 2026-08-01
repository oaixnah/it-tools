import { describe, expect, it, vi } from "vitest";

import {
  createFeedbackDependencies,
  getNetworkAddress,
  hmacNetworkIdentifier,
  type FeedbackServerConfig,
} from "./server";
import type { FeedbackSubmission } from "./types";

const config: FeedbackServerConfig = {
  turnstileSecret: "turnstile-secret",
  turnstileAllowedHostnames: ["tools.example.com"],
  resendApiKey: "resend-key",
  fromEmail: "IT Tools <feedback@tools.example.com>",
  toEmail: "maintainer@example.com",
  upstashUrl: "https://upstash.example.com",
  upstashToken: "upstash-token",
  rateLimitSecret: "rate-limit-secret",
};

const submission: FeedbackSubmission = {
  schemaVersion: 1,
  requestId: "018f4a56-0b88-7d32-8f2f-a1b2c3d4e5f6",
  category: "idea",
  message: "Please add a shortcut for sending output onward.",
  contactEmail: "person@example.com",
  contactConsent: true,
  locale: "en",
  pagePath: "/en/help",
  toolSlug: "json-formatter",
  appRevision: "test",
  turnstileToken: "token",
};

describe("feedback server adapters", () => {
  it("derives a stable HMAC identifier without exposing the network address", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });
    expect(getNetworkAddress(headers)).toBe("203.0.113.7");
    const identifier = hmacNetworkIdentifier(
      getNetworkAddress(headers),
      config.rateLimitSecret,
    );
    expect(identifier).toHaveLength(64);
    expect(identifier).not.toContain("203.0.113.7");
    expect(hmacNetworkIdentifier("203.0.113.7", config.rateLimitSecret)).toBe(
      identifier,
    );
  });

  it("checks all three Upstash limits using only the HMAC identifier", async () => {
    const fetcher = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        const body = String(init?.body);
        expect(body).toContain("anonymous-network-id");
        expect(body).not.toContain("203.0.113.7");
        expect(body).toContain('"5"');
        expect(body).toContain('"20"');
        expect(body).toContain('"500"');
        return Response.json({ result: [0, 47] });
      },
    );
    const result = await createFeedbackDependencies(config, fetcher).rateLimit(
      "anonymous-network-id",
    );
    expect(result).toEqual({ allowed: false, retryAfter: 47 });
  });

  it("requires a successful Turnstile action and allowed hostname", async () => {
    const verifiedFetch = vi.fn(async () =>
      Response.json({
        success: true,
        action: "feedback",
        hostname: "tools.example.com",
      }),
    );
    await expect(
      createFeedbackDependencies(config, verifiedFetch).verify(
        submission,
        "203.0.113.7",
      ),
    ).resolves.toBe("verified");

    const mismatchFetch = vi.fn(async () =>
      Response.json({
        success: true,
        action: "login",
        hostname: "tools.example.com",
      }),
    );
    await expect(
      createFeedbackDependencies(config, mismatchFetch).verify(
        submission,
        "203.0.113.7",
      ),
    ).resolves.toBe("failed");
  });

  it("sends plain text with request idempotency and keeps email out of subject", async () => {
    const fetcher = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        expect(headers.get("Idempotency-Key")).toBe(submission.requestId);
        expect(body).toHaveProperty("text");
        expect(body).not.toHaveProperty("html");
        expect(String(body.subject)).not.toContain(submission.contactEmail);
        expect(String(body.text)).toContain(submission.contactEmail);
        return Response.json({ id: "email-id" });
      },
    );
    await expect(
      createFeedbackDependencies(config, fetcher).deliver(submission),
    ).resolves.toBe(true);
  });
});
