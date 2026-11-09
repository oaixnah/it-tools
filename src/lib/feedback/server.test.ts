import { describe, expect, it, vi } from "vitest";

import {
  createFeedbackRuntime,
  getNetworkAddress,
  hmacNetworkIdentifier,
  readFeedbackConfig,
  readFeedbackPublicConfig,
  type FeedbackServerConfig,
} from "./server";
import type { FeedbackSubmission } from "./types";

const config: FeedbackServerConfig = {
  region: "global",
  provider: "turnstile-upstash-resend",
  providerConfig: {
    turnstileSecret: "turnstile-secret",
    turnstileAllowedHostnames: ["tools.example.com"],
    resendApiKey: "resend-key",
    fromEmail: "IT Tools <feedback@tools.example.com>",
    toEmail: "maintainer@example.com",
    upstashUrl: "https://upstash.example.com",
    upstashToken: "upstash-token",
  },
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
  it("selects the global adapter only for a complete global configuration", () => {
    const environment = {
      IT_TOOLS_DEPLOYMENT_REGION: "global",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site-key",
      TURNSTILE_SECRET_KEY: "turnstile-secret",
      TURNSTILE_ALLOWED_HOSTNAMES: "TOOLS.EXAMPLE.COM, tools-alt.example.com",
      RESEND_API_KEY: "resend-key",
      FEEDBACK_FROM_EMAIL: "feedback@tools.example.com",
      FEEDBACK_TO_EMAIL: "maintainer@example.com",
      UPSTASH_REDIS_REST_URL: "https://upstash.example.com",
      UPSTASH_REDIS_REST_TOKEN: "upstash-token",
      FEEDBACK_RATE_LIMIT_SECRET: "rate-limit-secret",
    };

    expect(readFeedbackConfig(environment)).toMatchObject({
      region: "global",
      provider: "turnstile-upstash-resend",
      providerConfig: {
        turnstileAllowedHostnames: [
          "tools.example.com",
          "tools-alt.example.com",
        ],
      },
    });
    expect(readFeedbackPublicConfig(environment)).toEqual({
      enabled: true,
      provider: "turnstile-upstash-resend",
      siteKey: "site-key",
      reason: null,
    });
  });

  it("fails closed in cn without exposing or selecting global providers", () => {
    const environment = {
      IT_TOOLS_DEPLOYMENT_REGION: "cn",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "wrong-region-site-key",
      TURNSTILE_SECRET_KEY: "wrong-region-secret",
      TURNSTILE_ALLOWED_HOSTNAMES: "tools.example.cn",
      RESEND_API_KEY: "wrong-region-resend-key",
      FEEDBACK_FROM_EMAIL: "feedback@tools.example.cn",
      FEEDBACK_TO_EMAIL: "maintainer@example.cn",
      UPSTASH_REDIS_REST_URL: "https://wrong-region.example.cn",
      UPSTASH_REDIS_REST_TOKEN: "wrong-region-token",
      FEEDBACK_RATE_LIMIT_SECRET: "wrong-region-rate-limit-secret",
    };

    expect(readFeedbackConfig(environment)).toBeNull();
    expect(readFeedbackPublicConfig(environment)).toEqual({
      enabled: false,
      provider: null,
      siteKey: "",
      reason: "provider-unavailable-in-region",
    });
  });

  it("keeps incomplete global configuration unavailable", () => {
    expect(
      readFeedbackPublicConfig({
        IT_TOOLS_DEPLOYMENT_REGION: "global",
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site-key",
      }),
    ).toEqual({
      enabled: false,
      provider: null,
      siteKey: "",
      reason: "configuration-unavailable",
    });
  });

  it("derives a stable HMAC identifier without exposing the network address", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });
    expect(
      getNetworkAddress(headers, {
        header: "x-forwarded-for",
        trustedHops: 2,
      }),
    ).toBe("203.0.113.7");
    expect(
      getNetworkAddress(headers, {
        header: "x-forwarded-for",
        trustedHops: 1,
      }),
    ).toBe("10.0.0.1");
    const address = getNetworkAddress(headers, {
      header: "x-forwarded-for",
      trustedHops: 2,
    })!;
    const identifier = hmacNetworkIdentifier(address, config.rateLimitSecret);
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
    const result = await createFeedbackRuntime(
      config,
      fetcher,
    ).provider.rateLimit("anonymous-network-id");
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
      createFeedbackRuntime(config, verifiedFetch).provider.verify(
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
      createFeedbackRuntime(config, mismatchFetch).provider.verify(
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
      createFeedbackRuntime(config, fetcher).provider.deliver(submission),
    ).resolves.toBe(true);
  });
});
