import { describe, expect, it } from "vitest";

import {
  emptyResponse,
  jsonResponse,
  privateEmptyResponse,
  privateJsonResponse,
} from "./response";

describe("server response helpers", () => {
  it("returns JSON with custom status and headers", async () => {
    const response = jsonResponse({ ok: false }, 400, {
      "Retry-After": "9",
    });
    expect(response.status).toBe(400);
    expect(response.headers.get("retry-after")).toBe("9");
    await expect(response.json()).resolves.toEqual({ ok: false });
  });

  it("adds private no-store headers and optional Retry-After", async () => {
    const response = privateJsonResponse({ ok: false }, 429, {
      headers: { "X-Request-ID": "request-id" },
      retryAfterSeconds: 12,
    });
    expect(response.status).toBe(429);
    expect(response.headers.get("cache-control")).toBe(
      "private, no-store, max-age=0",
    );
    expect(response.headers.get("x-request-id")).toBe("request-id");
    expect(response.headers.get("retry-after")).toBe("12");
    await expect(response.json()).resolves.toEqual({ ok: false });

    const withoutRetry = privateJsonResponse({ ok: true }, 200, {
      retryAfterSeconds: 0,
    });
    expect(withoutRetry.headers.get("retry-after")).toBeNull();
    expect(withoutRetry.headers.get("cache-control")).toBe(
      "private, no-store, max-age=0",
    );
  });

  it("returns empty responses with preserved headers", () => {
    const plain = emptyResponse(503);
    expect(plain.status).toBe(503);
    expect(plain.headers.get("content-type")).toBeNull();

    const empty = privateEmptyResponse(204, {
      headers: { ETag: '"etag"' },
      retryAfterSeconds: 3,
    });
    expect(empty.status).toBe(204);
    expect(empty.headers.get("cache-control")).toBe(
      "private, no-store, max-age=0",
    );
    expect(empty.headers.get("etag")).toBe('"etag"');
    expect(empty.headers.get("retry-after")).toBe("3");
    expect(empty.body).toBeNull();
  });
});
