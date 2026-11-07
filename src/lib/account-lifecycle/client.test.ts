import { describe, expect, it, vi } from "vitest";

import { requestAccountLifecycleOperation } from "./client";
import { resetSyncKeyConfirmation } from "./contracts";

const requestId = "00000000-0000-4000-8000-000000000001";

describe("account lifecycle client", () => {
  it("sends only the strict destructive request and rejects malformed responses", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({
        schemaVersion: 1,
        ok: true,
        operation: "reset-sync-key",
        reference: requestId,
        replayed: false,
      }),
    );
    await expect(
      requestAccountLifecycleOperation({
        operation: "reset-sync-key",
        requestId,
        confirmation: resetSyncKeyConfirmation.en,
        fetcher: fetcher as unknown as typeof fetch,
      }),
    ).resolves.toMatchObject({ ok: true });
    expect(fetcher.mock.calls[0]?.[0]).toBe("/api/account/sync-key");
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual({
      schemaVersion: 1,
      requestId,
      confirmation: resetSyncKeyConfirmation.en,
    });

    await expect(
      requestAccountLifecycleOperation({
        operation: "delete-account",
        requestId,
        confirmation: "DELETE MY ACCOUNT",
        fetcher: vi.fn(async () =>
          Response.json({ ok: true, email: "leak@example.com" }),
        ) as unknown as typeof fetch,
      }),
    ).resolves.toMatchObject({ ok: false, error: "UNAVAILABLE" });

    await expect(
      requestAccountLifecycleOperation({
        operation: "reset-sync-key",
        requestId,
        confirmation: resetSyncKeyConfirmation.en,
        fetcher: vi.fn(async () =>
          Response.json(
            {
              schemaVersion: 1,
              ok: true,
              operation: "reset-sync-key",
              reference: requestId,
              replayed: false,
            },
            { status: 503 },
          ),
        ) as unknown as typeof fetch,
      }),
    ).resolves.toMatchObject({ ok: false, error: "UNAVAILABLE" });
  });
});
