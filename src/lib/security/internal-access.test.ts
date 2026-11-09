import { describe, expect, it } from "vitest";

import {
  createInternalAccessGuard,
  readInternalAccessPolicy,
} from "./internal-access";

function environment(overrides: Record<string, string> = {}) {
  return {
    IT_TOOLS_CLIENT_IP_HEADER: "x-real-ip",
    IT_TOOLS_CLIENT_IP_HOPS: "1",
    ...overrides,
  };
}

describe("internal access policy", () => {
  it("defaults to no allowlist and 60 requests per minute", () => {
    expect(readInternalAccessPolicy({})).toEqual({
      allowedCidrs: [],
      rateLimitPerMinute: 60,
    });
  });

  it("parses IPv4 and IPv6 CIDR allowlists", () => {
    const policy = readInternalAccessPolicy(
      environment({
        IT_TOOLS_INTERNAL_ALLOWED_CIDRS: "203.0.113.0/24, 2001:db8::/32",
      }),
    );
    expect(policy?.allowedCidrs).toHaveLength(2);
    expect(policy?.allowedCidrs[0]).toMatchObject({
      source: "203.0.113.0/24",
      version: 4,
    });
    expect(policy?.allowedCidrs[1]).toMatchObject({
      source: "2001:db8::/32",
      version: 6,
    });
  });

  it("fails closed for malformed policy values", () => {
    expect(
      readInternalAccessPolicy({
        IT_TOOLS_INTERNAL_ALLOWED_CIDRS: "203.0.113.0/33",
      }),
    ).toBeNull();
    expect(
      readInternalAccessPolicy({
        IT_TOOLS_INTERNAL_ALLOWED_CIDRS: Array.from(
          { length: 33 },
          () => "203.0.113.0/24",
        ).join(","),
      }),
    ).toBeNull();
    expect(
      readInternalAccessPolicy({
        IT_TOOLS_INTERNAL_RATE_LIMIT_PER_MINUTE: "601",
      }),
    ).toBeNull();
    expect(
      readInternalAccessPolicy({
        IT_TOOLS_INTERNAL_RATE_LIMIT_PER_MINUTE: "fast",
      }),
    ).toBeNull();
  });
});

describe("internal access guard", () => {
  it("allows addresses inside the configured CIDRs and denies the rest", () => {
    const guard = createInternalAccessGuard("readiness", {
      environment: () =>
        environment({
          IT_TOOLS_INTERNAL_ALLOWED_CIDRS: "203.0.113.0/24",
        }),
    });

    expect(guard(new Headers({ "x-real-ip": "203.0.113.9" }))).toEqual({
      ok: true,
    });
    expect(guard(new Headers({ "x-real-ip": "198.51.100.9" }))).toEqual({
      ok: false,
      status: 403,
      code: "FORBIDDEN",
    });
    expect(guard(new Headers())).toEqual({
      ok: false,
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("matches IPv6 allowlists", () => {
    const guard = createInternalAccessGuard("readiness", {
      environment: () =>
        environment({
          IT_TOOLS_CLIENT_IP_HEADER: "cf-connecting-ip",
          IT_TOOLS_INTERNAL_ALLOWED_CIDRS: "2001:db8::/32",
        }),
    });

    expect(guard(new Headers({ "cf-connecting-ip": "2001:db8::1" }))).toEqual({
      ok: true,
    });
    expect(guard(new Headers({ "cf-connecting-ip": "2001:db9::1" }))).toEqual({
      ok: false,
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("fails closed when an allowlist lacks a trusted proxy policy", () => {
    const guard = createInternalAccessGuard("readiness", {
      environment: () => ({
        IT_TOOLS_INTERNAL_ALLOWED_CIDRS: "203.0.113.0/24",
      }),
    });

    expect(guard(new Headers({ "x-real-ip": "203.0.113.9" }))).toEqual({
      ok: false,
      status: 503,
      code: "UNAVAILABLE",
    });
  });

  it("rate limits per route and resolved address", () => {
    let now = 0;
    const guard = createInternalAccessGuard("readiness", {
      environment: () =>
        environment({
          IT_TOOLS_INTERNAL_RATE_LIMIT_PER_MINUTE: "1",
        }),
      now: () => now,
    });

    expect(guard(new Headers({ "x-real-ip": "203.0.113.9" }))).toEqual({
      ok: true,
    });
    expect(guard(new Headers({ "x-real-ip": "203.0.113.10" }))).toEqual({
      ok: true,
    });
    expect(guard(new Headers({ "x-real-ip": "203.0.113.9" }))).toEqual({
      ok: false,
      status: 429,
      code: "RATE_LIMITED",
      retryAfter: 60,
    });

    now = 60_000;
    expect(guard(new Headers({ "x-real-ip": "203.0.113.9" }))).toEqual({
      ok: true,
    });
  });

  it("fails closed for malformed policy values", () => {
    const guard = createInternalAccessGuard("readiness", {
      environment: () =>
        environment({
          IT_TOOLS_INTERNAL_RATE_LIMIT_PER_MINUTE: "many",
        }),
    });

    expect(guard(new Headers())).toEqual({
      ok: false,
      status: 503,
      code: "UNAVAILABLE",
    });
  });
});
