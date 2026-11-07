import { describe, expect, it, vi } from "vitest";

import { createResendAuthEmailProvider } from "./email-provider";

describe("Resend auth email provider", () => {
  it("sends only a plain-text one-time link with an opaque idempotency key", async () => {
    const fetcher = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response(null, { status: 202 }),
    );
    const provider = createResendAuthEmailProvider(
      { apiKey: "re_test", fromEmail: "login@example.com" },
      fetcher as typeof fetch,
    );
    await provider.sendMagicLink({
      email: "person@example.com",
      url: "https://tools.example.com/api/auth/magic-link/verify?token=secret",
      token: "secret",
    });
    const [, request] = fetcher.mock.calls[0]!;
    const body = JSON.parse(String(request?.body));
    expect(body).toMatchObject({
      to: ["person@example.com"],
      subject: "Sign in to IT Tools",
    });
    expect(body.html).toBeUndefined();
    expect(body.text).toContain("expires in 5 minutes");
    expect(request?.headers).not.toMatchObject({ "Idempotency-Key": "secret" });
  });

  it("fails closed when delivery is rejected", async () => {
    const provider = createResendAuthEmailProvider(
      { apiKey: "re_test", fromEmail: "login@example.com" },
      (async () => new Response(null, { status: 500 })) as typeof fetch,
    );
    await expect(
      provider.sendMagicLink({
        email: "person@example.com",
        url: "https://tools.example.com/link",
        token: "secret",
      }),
    ).rejects.toThrow("AUTH_EMAIL_DELIVERY_FAILED");
  });
});
