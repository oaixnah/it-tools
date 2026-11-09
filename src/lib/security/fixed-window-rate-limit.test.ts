import { describe, expect, it } from "vitest";

import { createFixedWindowRateLimit } from "./fixed-window-rate-limit";

describe("fixed window rate limit", () => {
  it("allows requests up to the limit and reports a retry delay", () => {
    let now = 1_000;
    const limiter = createFixedWindowRateLimit({
      windowMs: 60_000,
      now: () => now,
    });

    expect(limiter.check("client", 2)).toEqual({ allowed: true });
    now += 1_000;
    expect(limiter.check("client", 2)).toEqual({ allowed: true });
    expect(limiter.check("client", 2)).toEqual({
      allowed: false,
      retryAfter: 59,
    });
  });

  it("resets after the fixed window and isolates keys", () => {
    let now = 0;
    const limiter = createFixedWindowRateLimit({
      windowMs: 1_000,
      now: () => now,
    });

    expect(limiter.check("a", 1)).toEqual({ allowed: true });
    expect(limiter.check("a", 1).allowed).toBe(false);
    expect(limiter.check("b", 1).allowed).toBe(true);
    now = 1_000;
    expect(limiter.check("a", 1)).toEqual({ allowed: true });
  });

  it("treats a zero limit as disabled", () => {
    const limiter = createFixedWindowRateLimit({ windowMs: 1_000 });
    expect(limiter.check("client", 0)).toEqual({ allowed: true });
  });

  it("rejects invalid construction options", () => {
    expect(() => createFixedWindowRateLimit({ windowMs: 0 })).toThrow(
      /windowMs/u,
    );
    expect(() =>
      createFixedWindowRateLimit({ windowMs: 1_000, maxEntries: 0 }),
    ).toThrow(/maxEntries/u);
  });
});
