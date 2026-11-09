import { describe, expect, it } from "vitest";

import { analyzeCacheControl } from "./transform";

describe("analyzeCacheControl", () => {
  it("applies s-maxage and max-age separately for shared and private caches", () => {
    const result = analyzeCacheControl({
      context: "response",
      headers: "Cache-Control: public, max-age=60, s-maxage=120",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.privateCache).toMatchObject({
      store: true,
      reuseWithoutValidation: true,
      freshnessSeconds: "60",
      freshnessSource: "max-age",
    });
    expect(result.value.sharedCache).toMatchObject({
      store: true,
      freshnessSeconds: "120",
      freshnessSource: "s-maxage",
    });
  });

  it("honors no-store/private/no-cache and reports conflicts", () => {
    const result = analyzeCacheControl({
      context: "response",
      headers: "Cache-Control: private, public, no-store, no-cache, max-age=60",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.privateCache.store).toBe(false);
    expect(result.value.sharedCache.store).toBe(false);
    expect(result.value.privateCache.reuseWithoutValidation).toBe(false);
    expect(result.value.warnings.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        "CONFLICTING_VISIBILITY",
        "NO_STORE_WITH_FRESHNESS",
      ]),
    );
  });

  it("applies field-qualified no-cache and private without disabling reuse or storage", () => {
    const result = analyzeCacheControl({
      context: "response",
      headers:
        'Cache-Control: max-age=60, no-cache="Set-Cookie", private="Set-Cookie"',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.privateCache).toMatchObject({
      store: true,
      reuseWithoutValidation: true,
    });
    expect(result.value.sharedCache).toMatchObject({
      store: true,
      reuseWithoutValidation: true,
    });
    expect(result.value.sharedCache.reasons.join(" ")).toContain(
      "private only excludes",
    );
    expect(result.value.sharedCache.reasons.join(" ")).toContain(
      "no-cache only requires validation",
    );
  });

  it("uses Expires minus Date only when max-age is absent", () => {
    const result = analyzeCacheControl({
      context: "response",
      headers: [
        "Date: Wed, 21 Oct 2015 07:28:00 GMT",
        "Expires: Wed, 21 Oct 2015 07:30:00 GMT",
        "Cache-Control: public",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.privateCache.freshnessSeconds).toBe("120");
      expect(result.value.privateCache.freshnessSource).toBe("expires");
    }
  });

  it("preserves extensions, detects duplicates, and clamps large deltas", () => {
    const result = analyzeCacheControl({
      context: "response",
      headers: 'Cache-Control: max-age=999999999999, max-age=20, future="a,b"',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.privateCache.freshnessSeconds).toBe("2147483648");
    expect(result.value.directives).toContainEqual({
      name: "future",
      value: "a,b",
      known: false,
    });
    expect(result.value.warnings.map((item) => item.code)).toEqual(
      expect.arrayContaining(["DUPLICATE_DIRECTIVE", "UNKNOWN_DIRECTIVE"]),
    );
  });

  it("interprets request restrictions and rejects invalid inputs", () => {
    const result = analyzeCacheControl({
      context: "request",
      headers: "Cache-Control: no-cache, only-if-cached, max-age=0",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.privateCache.reuseWithoutValidation).toBe(false);
    }
    expect(
      analyzeCacheControl({
        context: "response",
        headers: "Content-Type: text/plain",
      }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "cache-control" }),
    });
    expect(
      analyzeCacheControl({
        context: "response",
        headers: 'Cache-Control: max-age="broken',
      }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "INVALID_INPUT" }),
    });
  });
});
