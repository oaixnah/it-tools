import { describe, expect, it, vi } from "vitest";

import { proContractSchemaVersion } from "@/lib/pro/contracts";
import {
  deleteEncryptedWorkflowSync,
  listWorkflowSync,
  putEncryptedWorkflowSync,
} from "./client";
import {
  syncTestEnvelope,
  syncTestRequestId,
  syncTestTombstone,
} from "./test-fixtures";

function fetcher(response: Response) {
  return vi.fn(
    async (_input: string | URL | Request, _init?: RequestInit) => response,
  );
}

describe("workflow sync browser client", () => {
  it("uses create and update preconditions with idempotency keys", async () => {
    const createFetch = fetcher(
      new Response(null, { status: 201, headers: { ETag: '"revision:1"' } }),
    );
    await expect(
      putEncryptedWorkflowSync(syncTestEnvelope(), {
        requestId: syncTestRequestId(200),
        fetcher: createFetch as unknown as typeof fetch,
      }),
    ).resolves.toMatchObject({ ok: true, status: 201, etag: '"revision:1"' });
    const createRequest = createFetch.mock.calls[0]![1] as RequestInit;
    const createHeaders = new Headers(createRequest.headers);
    expect(createHeaders.get("if-none-match")).toBe("*");
    expect(createHeaders.get("idempotency-key")).toBe(syncTestRequestId(200));
    expect(createHeaders.get("x-workflow-sync-key-version")).toBe("1");

    const deleteFetch = fetcher(
      new Response(null, { status: 204, headers: { ETag: '"revision:2"' } }),
    );
    await deleteEncryptedWorkflowSync(syncTestTombstone(), {
      etag: '"revision:1"',
      keyVersion: 1,
      requestId: syncTestRequestId(201),
      fetcher: deleteFetch as unknown as typeof fetch,
    });
    const deleteRequest = deleteFetch.mock.calls[0]![1] as RequestInit;
    expect(deleteRequest.method).toBe("DELETE");
    expect(new Headers(deleteRequest.headers).get("if-match")).toBe(
      '"revision:1"',
    );
  });

  it("maps conflicts, retry guidance, malformed responses, and offline state", async () => {
    const conflict = fetcher(
      Response.json(
        {
          schemaVersion: proContractSchemaVersion,
          ok: false,
          error: "SYNC_CONFLICT",
          requestId: syncTestRequestId(202),
        },
        { status: 412, headers: { ETag: '"revision:3"' } },
      ),
    );
    await expect(
      putEncryptedWorkflowSync(syncTestEnvelope(), {
        etag: '"revision:1"',
        fetcher: conflict as unknown as typeof fetch,
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: "SYNC_CONFLICT",
      currentEtag: '"revision:3"',
    });

    await expect(
      listWorkflowSync({
        fetcher: fetcher(
          new Response("bad", { status: 500 }),
        ) as unknown as typeof fetch,
      }),
    ).resolves.toEqual({
      ok: false,
      error: "INVALID_RESPONSE",
      requestId: null,
    });
    const offline = vi.fn(async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    await expect(listWorkflowSync({ fetcher: offline })).resolves.toEqual({
      ok: false,
      error: "OFFLINE",
      requestId: null,
    });
  });

  it("rejects malformed idempotency keys and update ETags before fetch", async () => {
    const neverFetch = vi.fn() as unknown as typeof fetch;
    await expect(
      putEncryptedWorkflowSync(syncTestEnvelope(), {
        requestId: "not-a-uuid",
        fetcher: neverFetch,
      }),
    ).resolves.toEqual({
      ok: false,
      error: "INVALID_REQUEST",
      requestId: null,
    });
    await expect(
      putEncryptedWorkflowSync(syncTestEnvelope(), {
        etag: 'W/"weak"',
        fetcher: neverFetch,
      }),
    ).resolves.toMatchObject({ ok: false, error: "INVALID_REQUEST" });
    expect(neverFetch).not.toHaveBeenCalled();
  });
});
