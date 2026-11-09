import { describe, expect, it } from "vitest";

import { analyzeCors } from "./transform";

const base = {
  requestOrigin: "https://app.example",
  targetUrl: "https://api.example/data",
  method: "GET",
  requestHeaders: "",
  credentials: "omit" as const,
  responseHeaders: "Access-Control-Allow-Origin: https://app.example",
};

describe("analyzeCors", () => {
  it("allows same-origin requests without CORS response fields", () => {
    const result = analyzeCors({
      ...base,
      targetUrl: "https://app.example/data",
      responseHeaders: "Content-Type: application/json",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toMatchObject({
        sameOrigin: true,
        preflightRequired: false,
        readable: true,
      });
    }
  });

  it("allows a simple cross-origin response with matching origin", () => {
    const result = analyzeCors(base);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toMatchObject({
        sameOrigin: false,
        preflightRequired: false,
        actualResponseAllowed: true,
        readable: true,
      });
    }
  });

  it("requires and validates preflight method and request headers", () => {
    const result = analyzeCors({
      ...base,
      method: "PUT",
      requestHeaders: "X-Trace: one\nContent-Type: application/json",
      responseHeaders: [
        "Access-Control-Allow-Origin: https://app.example",
        "Access-Control-Allow-Methods: PUT",
        "Access-Control-Allow-Headers: x-trace, content-type",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.preflightRequired).toBe(true);
      expect(result.value.preflightAllowed).toBe(true);
      expect(result.value.nonSafelistedRequestHeaders).toEqual([
        "content-type",
        "x-trace",
      ]);
    }
  });

  it("treats a simple Range header as safelisted and multi-range as preflighted", () => {
    const simple = analyzeCors({
      ...base,
      requestHeaders: "Range: bytes=0-1",
    });
    expect(simple.ok).toBe(true);
    if (simple.ok) {
      expect(simple.value.preflightRequired).toBe(false);
      expect(simple.value.readable).toBe(true);
      expect(simple.value.nonSafelistedRequestHeaders).toEqual([]);
    }

    const complex = analyzeCors({
      ...base,
      requestHeaders: "Range: bytes=0-1, 5-6",
    });
    expect(complex.ok).toBe(true);
    if (complex.ok) {
      expect(complex.value.preflightRequired).toBe(true);
      expect(complex.value.nonSafelistedRequestHeaders).toEqual(["range"]);
    }
  });

  it("does not let a header wildcard allow Authorization", () => {
    const result = analyzeCors({
      ...base,
      requestHeaders: "Authorization: Bearer token",
      responseHeaders: [
        "Access-Control-Allow-Origin: https://app.example",
        "Access-Control-Allow-Methods: GET",
        "Access-Control-Allow-Headers: *",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.preflightRequired).toBe(true);
      expect(result.value.preflightAllowed).toBe(false);
      expect(result.value.readable).toBe(false);
    }
  });

  it("does not require Allow-Methods for a safelisted method", () => {
    const result = analyzeCors({
      ...base,
      requestHeaders: "X-Trace: one",
      responseHeaders: [
        "Access-Control-Allow-Origin: https://app.example",
        "Access-Control-Allow-Headers: X-Trace",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.preflightRequired).toBe(true);
      expect(result.value.preflightAllowed).toBe(true);
      expect(result.value.readable).toBe(true);
    }
  });

  it("rejects credentialed wildcards and missing credential permission", () => {
    const result = analyzeCors({
      ...base,
      credentials: "include",
      responseHeaders: "Access-Control-Allow-Origin: *",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.readable).toBe(false);
      expect(result.value.warnings).toContainEqual(
        expect.objectContaining({ code: "WILDCARD_WITH_CREDENTIALS" }),
      );
    }
  });

  it("supports null origins and explicit exposed headers", () => {
    const result = analyzeCors({
      ...base,
      requestOrigin: "null",
      responseHeaders: [
        "Access-Control-Allow-Origin: null",
        "Access-Control-Expose-Headers: X-Request-Id",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.readable).toBe(true);
      expect(result.value.exposedResponseHeaders).toContain("x-request-id");
    }
  });

  it("validates origins, methods, and duplicate allowed-origin fields", () => {
    expect(analyzeCors({ ...base, requestOrigin: "file://local" })).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "requestOrigin" }),
    });
    expect(analyzeCors({ ...base, method: "bad method" })).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "method" }),
    });
    const duplicate = analyzeCors({
      ...base,
      responseHeaders:
        "Access-Control-Allow-Origin: *\nAccess-Control-Allow-Origin: https://app.example",
    });
    expect(duplicate.ok).toBe(true);
    if (duplicate.ok) {
      expect(duplicate.value.readable).toBe(false);
      expect(duplicate.value.warnings).toContainEqual(
        expect.objectContaining({ code: "MULTIPLE_ALLOW_ORIGIN" }),
      );
    }
  });
});
