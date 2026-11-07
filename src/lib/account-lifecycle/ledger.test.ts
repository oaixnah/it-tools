import { describe, expect, it, vi } from "vitest";

import { createHttpAccountDeletionLedger } from "./ledger";

const requestId = "00000000-0000-4000-8000-000000000001";
const marker = {
  requestId,
  accountHash: "a".repeat(64),
  deploymentRegion: "global" as const,
  requestedAt: 1_000,
  completedAt: 1_001,
  replayUntil: 2_000,
};

describe("account deletion ledger adapter", () => {
  it("delivers only the anonymous marker with idempotency and a timeout signal", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({ ok: true, reference: requestId }, { status: 202 }),
    );
    const ledger = createHttpAccountDeletionLedger({
      url: "https://ledger.example/v1/deletions",
      token: "regional-ledger-token-value-123456",
      fetcher: fetcher as unknown as typeof fetch,
    });
    await expect(ledger.deliver(marker)).resolves.toBeUndefined();
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe("https://ledger.example/v1/deletions");
    const headers = new Headers(init?.headers);
    expect(headers.get("idempotency-key")).toBe(requestId);
    expect(headers.get("authorization")).toBe(
      "Bearer regional-ledger-token-value-123456",
    );
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const body = String(init?.body);
    expect(JSON.parse(body)).toEqual({ schemaVersion: 1, ...marker });
    expect(body).not.toMatch(/accountId|customer|email|ciphertext/u);
  });

  it("fails closed on malformed acknowledgements", async () => {
    const ledger = createHttpAccountDeletionLedger({
      url: "https://ledger.example/v1/deletions",
      token: "regional-ledger-token-value-123456",
      fetcher: vi.fn(async () =>
        Response.json({ ok: true, reference: crypto.randomUUID() }),
      ) as unknown as typeof fetch,
    });
    await expect(ledger.deliver(marker)).rejects.toThrow(
      "DELETION_LEDGER_REJECTED",
    );
  });

  it("rejects oversized ledger responses", async () => {
    const ledger = createHttpAccountDeletionLedger({
      url: "https://ledger.example/v1/deletions",
      token: "regional-ledger-token-value-123456",
      fetcher: vi.fn(
        async () => new Response("x".repeat(2_049), { status: 202 }),
      ) as unknown as typeof fetch,
    });
    await expect(ledger.deliver(marker)).rejects.toThrow(
      "DELETION_LEDGER_REJECTED",
    );
  });
});
