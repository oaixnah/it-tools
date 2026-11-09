import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

const body = {
  schemaVersion: 1,
  requestId: "018f4a56-0b88-7d32-8f2f-a1b2c3d4e5f6",
  category: "bug",
  message: "The output panel does not stay selected on mobile.",
  contactConsent: false,
  locale: "en",
  pagePath: "/en/help",
  appRevision: "test",
  turnstileToken: "token",
};

function request(value: unknown = body) {
  return new Request("https://tools.example.com/api/feedback", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-real-ip": "203.0.113.9",
    },
    body: JSON.stringify(value),
  });
}

describe("POST /api/feedback", () => {
  beforeEach(() => {
    vi.stubEnv("IT_TOOLS_DEPLOYMENT_REGION", "global");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "turnstile-secret");
    vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "tools.example.com");
    vi.stubEnv("RESEND_API_KEY", "resend-key");
    vi.stubEnv("FEEDBACK_FROM_EMAIL", "feedback@tools.example.com");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "maintainer@example.com");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://upstash.example.com");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "upstash-token");
    vi.stubEnv("FEEDBACK_RATE_LIMIT_SECRET", "rate-secret");
    vi.stubEnv("IT_TOOLS_CLIENT_IP_HEADER", "x-real-ip");
    vi.stubEnv("IT_TOOLS_CLIENT_IP_HOPS", "1");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns 202 after validation, limiting, verification, and delivery", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ result: [1, 0] }))
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          action: "feedback",
          hostname: "tools.example.com",
        }),
      )
      .mockResolvedValueOnce(Response.json({ id: "email-id" }));
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(request());
    expect(response.status).toBe(202);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      reference: body.requestId,
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("maps rate limiting and includes Retry-After", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ result: [0, 91] })),
    );
    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("91");
    await expect(response.json()).resolves.toEqual({
      ok: false,
      code: "RATE_LIMITED",
    });
  });

  it("reports unavailable configuration without calling external services", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(request());
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      code: "UNAVAILABLE",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("keeps cn unavailable even when global provider variables are present", async () => {
    vi.stubEnv("IT_TOOLS_DEPLOYMENT_REGION", "cn");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(request());
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      code: "UNAVAILABLE",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("maps verification and delivery failures", async () => {
    const verificationFetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ result: [1, 0] }))
      .mockResolvedValueOnce(
        Response.json({
          success: false,
          "error-codes": ["invalid-input-response"],
        }),
      );
    vi.stubGlobal("fetch", verificationFetch);
    const verification = await POST(request());
    expect(verification.status).toBe(400);
    await expect(verification.json()).resolves.toMatchObject({
      code: "VERIFICATION_FAILED",
    });

    const deliveryFetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ result: [1, 0] }))
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          action: "feedback",
          hostname: "tools.example.com",
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ message: "failed" }, { status: 500 }),
      );
    vi.stubGlobal("fetch", deliveryFetch);
    const delivery = await POST(request());
    expect(delivery.status).toBe(502);
    await expect(delivery.json()).resolves.toMatchObject({
      code: "DELIVERY_FAILED",
    });
  });

  it("uses only the configured trusted forwarded hop", async () => {
    vi.stubEnv("IT_TOOLS_CLIENT_IP_HEADER", "x-forwarded-for");
    vi.stubEnv("IT_TOOLS_CLIENT_IP_HOPS", "1");
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ result: [1, 0] }))
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          action: "feedback",
          hostname: "tools.example.com",
        }),
      )
      .mockResolvedValueOnce(Response.json({ id: "email-id" }));
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(
      new Request("https://tools.example.com/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.7, 198.51.100.9",
        },
        body: JSON.stringify(body),
      }),
    );
    expect(response.status).toBe(202);
    expect(fetcher).toHaveBeenCalledTimes(3);
    const verificationInit = fetcher.mock.calls[1]![1] as RequestInit;
    const verificationBody = JSON.parse(
      String(verificationInit.body),
    ) as Record<string, unknown>;
    expect(verificationBody.remoteip).toBe("198.51.100.9");
  });

  it("fails closed when the trusted client address is unavailable", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(
      new Request("https://tools.example.com/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
    expect(response.status).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("fails closed when the client IP policy is invalid", async () => {
    vi.stubEnv("IT_TOOLS_CLIENT_IP_HEADER", "forwarded");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects invalid and oversized JSON before external requests", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await POST(request({ ...body, message: "short" }))).status).toBe(
      400,
    );
    expect(
      (
        await POST(
          new Request("https://tools.example.com/api/feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...body, message: "x".repeat(8_200) }),
          }),
        )
      ).status,
    ).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
