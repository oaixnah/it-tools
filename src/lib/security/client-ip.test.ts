import { describe, expect, it } from "vitest";

import { readClientIpPolicy, resolveClientAddress } from "./client-ip";

describe("trusted client IP resolution", () => {
  it("requires an explicit header policy in production", () => {
    expect(readClientIpPolicy({ NODE_ENV: "production" })).toBeNull();
    expect(
      readClientIpPolicy({
        NODE_ENV: "production",
        IT_TOOLS_CLIENT_IP_HEADER: "none",
      }),
    ).toBeNull();
    expect(
      readClientIpPolicy({
        NODE_ENV: "production",
        IT_TOOLS_CLIENT_IP_HEADER: "x-real-ip",
      }),
    ).toEqual({ header: "x-real-ip", trustedHops: 1 });
  });

  it("allows a development-only unknown address policy", () => {
    const policy = readClientIpPolicy({
      NODE_ENV: "development",
      IT_TOOLS_CLIENT_IP_HEADER: "none",
    });
    expect(policy).toEqual({ header: "none", trustedHops: 0 });
    expect(resolveClientAddress(new Headers(), policy!)).toBe("unknown");
  });

  it("reads only the configured trusted proxy header", () => {
    const headers = new Headers({
      "cf-connecting-ip": "198.51.100.7",
      "x-real-ip": "198.51.100.8",
      "x-forwarded-for": "203.0.113.4",
    });
    expect(
      resolveClientAddress(headers, {
        header: "cf-connecting-ip",
        trustedHops: 1,
      }),
    ).toBe("198.51.100.7");
    expect(
      resolveClientAddress(headers, { header: "x-real-ip", trustedHops: 1 }),
    ).toBe("198.51.100.8");
    expect(
      resolveClientAddress(headers, {
        header: "x-forwarded-for",
        trustedHops: 1,
      }),
    ).toBe("203.0.113.4");
  });

  it("ignores spoofed leftmost forwarded entries", () => {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.7, 198.51.100.9, 10.0.0.1",
    });

    expect(
      resolveClientAddress(headers, {
        header: "x-forwarded-for",
        trustedHops: 1,
      }),
    ).toBe("10.0.0.1");
    expect(
      resolveClientAddress(headers, {
        header: "x-forwarded-for",
        trustedHops: 2,
      }),
    ).toBe("198.51.100.9");
  });

  it("normalizes valid IPv6 and rejects invalid or incomplete values", () => {
    expect(
      resolveClientAddress(
        new Headers({ "cf-connecting-ip": "2001:0db8:0:0:0:0:0:1" }),
        { header: "cf-connecting-ip", trustedHops: 1 },
      ),
    ).toBe("2001:db8::1");
    expect(
      resolveClientAddress(
        new Headers({ "cf-connecting-ip": "not-an-address" }),
        { header: "cf-connecting-ip", trustedHops: 1 },
      ),
    ).toBeNull();
    expect(
      resolveClientAddress(new Headers({ "x-forwarded-for": "203.0.113.7" }), {
        header: "x-forwarded-for",
        trustedHops: 2,
      }),
    ).toBeNull();
    expect(
      resolveClientAddress(new Headers(), {
        header: "x-real-ip",
        trustedHops: 1,
      }),
    ).toBeNull();
  });

  it("rejects malformed policies", () => {
    expect(
      readClientIpPolicy({
        IT_TOOLS_CLIENT_IP_HEADER: "x-forwarded-for",
        IT_TOOLS_CLIENT_IP_HOPS: "0",
      }),
    ).toBeNull();
    expect(
      readClientIpPolicy({
        IT_TOOLS_CLIENT_IP_HEADER: "x-forwarded-for",
        IT_TOOLS_CLIENT_IP_HOPS: "9",
      }),
    ).toBeNull();
    expect(
      readClientIpPolicy({
        IT_TOOLS_CLIENT_IP_HEADER: "x-real-ip",
        IT_TOOLS_CLIENT_IP_HOPS: "2",
      }),
    ).toBeNull();
    expect(
      readClientIpPolicy({
        IT_TOOLS_CLIENT_IP_HEADER: "forwarded",
      }),
    ).toBeNull();
  });
});
