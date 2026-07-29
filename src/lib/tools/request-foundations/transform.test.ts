import { describe, expect, it } from "vitest";

import {
  inspectAndCompareUrls,
  inspectHttpUrl,
  maximumRequestUrlBytes,
} from "./transform";

describe("request foundation URL inspection", () => {
  it("normalizes an absolute URL and preserves ordered repeated query values", () => {
    const result = inspectHttpUrl(
      "HTTPS://例え.テスト:443/a b/%7e?q=one&q=&x=%E2%9C%93#part%201",
    );

    expect(result).toEqual({
      ok: true,
      value: {
        input: "HTTPS://例え.テスト:443/a b/%7e?q=one&q=&x=%E2%9C%93#part%201",
        serialized:
          "https://xn--r8jz45g.xn--zckzah/a%20b/%7e?q=one&q=&x=%E2%9C%93#part%201",
        protocol: "https:",
        origin: "https://xn--r8jz45g.xn--zckzah",
        hostname: "xn--r8jz45g.xn--zckzah",
        host: "xn--r8jz45g.xn--zckzah",
        port: "",
        pathname: "/a%20b/%7e",
        search: "?q=one&q=&x=%E2%9C%93",
        query: [
          { name: "q", value: "one" },
          { name: "q", value: "" },
          { name: "x", value: "✓" },
        ],
        hash: "#part%201",
        fragment: "part%201",
        requestTarget: "/a%20b/%7e?q=one&q=&x=%E2%9C%93",
      },
    });
  });

  it("reports IPv6 host details and a default path", () => {
    const result = inspectHttpUrl("http://[2001:db8::1]:80");
    expect(result).toMatchObject({
      ok: true,
      value: {
        serialized: "http://[2001:db8::1]/",
        origin: "http://[2001:db8::1]",
        hostname: "[2001:db8::1]",
        host: "[2001:db8::1]",
        port: "",
        pathname: "/",
        requestTarget: "/",
      },
    });
  });

  it.each([
    ["", "EMPTY_INPUT", "primaryUrl"],
    ["example.com/path", "INVALID_INPUT", "primaryUrl"],
    ["https://exa mple.com", "INVALID_INPUT", "primaryUrl"],
    ["ftp://example.com/file", "UNSUPPORTED_VALUE", "primaryUrl"],
    ["https://user@example.com/", "UNSUPPORTED_VALUE", "primaryUrl"],
    ["https://user:pass@example.com/", "UNSUPPORTED_VALUE", "primaryUrl"],
    ["https://example.com/\0", "INVALID_INPUT", "primaryUrl"],
  ])("rejects %j", (input, code, path) => {
    expect(inspectHttpUrl(input)).toMatchObject({
      ok: false,
      error: { code, path },
    });
  });

  it("enforces the UTF-8 byte limit per URL", () => {
    const exact = `https://example.com/${"a".repeat(
      maximumRequestUrlBytes - "https://example.com/".length,
    )}`;
    expect(inspectHttpUrl(exact).ok).toBe(true);
    expect(inspectHttpUrl(`${exact}a`)).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
  });

  it("compares canonical URLs, fragmentless resources, and origins", () => {
    const sameResource = inspectAndCompareUrls({
      primaryUrl: "HTTPS://EXAMPLE.COM:443/docs?q=1#one",
      comparisonUrl: "https://example.com/docs?q=1#two",
    });
    expect(sameResource).toMatchObject({
      ok: true,
      value: {
        matches: {
          sameCanonicalUrl: false,
          sameResource: true,
          sameOrigin: true,
        },
      },
    });

    const sameOrigin = inspectAndCompareUrls({
      primaryUrl: "https://example.com/docs",
      comparisonUrl: "https://example.com/other",
    });
    expect(sameOrigin).toMatchObject({
      ok: true,
      value: {
        matches: {
          sameCanonicalUrl: false,
          sameResource: false,
          sameOrigin: true,
        },
      },
    });

    const differentOrigin = inspectAndCompareUrls({
      primaryUrl: "https://example.com/",
      comparisonUrl: "http://example.com/",
    });
    expect(differentOrigin).toMatchObject({
      ok: true,
      value: { matches: { sameOrigin: false } },
    });
  });

  it("omits comparison output when the optional URL is blank", () => {
    const result = inspectAndCompareUrls({
      primaryUrl: "https://example.com",
      comparisonUrl: "  ",
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        primary: { serialized: "https://example.com/" },
        report: expect.stringContaining("URL Inspection Report"),
      },
    });
    if (result.ok) {
      expect(result.value.comparison).toBeUndefined();
      expect(result.value.matches).toBeUndefined();
      expect(result.value.report).not.toContain("[Comparison]");
    }
  });

  it("identifies comparison input errors and emits a deterministic report", () => {
    expect(
      inspectAndCompareUrls({
        primaryUrl: "https://example.com",
        comparisonUrl: "ftp://example.com",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "comparisonUrl" },
    });

    const first = inspectAndCompareUrls({
      primaryUrl: "https://example.com/path?a=1&a=2#first",
      comparisonUrl: "https://example.com/path?a=1&a=2#second",
    });
    const second = inspectAndCompareUrls({
      primaryUrl: "https://example.com/path?a=1&a=2#first",
      comparisonUrl: "https://example.com/path?a=1&a=2#second",
    });
    expect(first).toEqual(second);
    if (first.ok) {
      expect(first.value.report).toBe(
        [
          "URL Inspection Report",
          "",
          "[Primary URL]",
          "Input: https://example.com/path?a=1&a=2#first",
          "Serialized: https://example.com/path?a=1&a=2#first",
          "Protocol: https:",
          "Origin: https://example.com",
          "Hostname: example.com",
          "Host: example.com",
          "Port: (default)",
          "Pathname: /path",
          "Search: ?a=1&a=2",
          "Query parameters: 2",
          '  1. "a" = "1"',
          '  2. "a" = "2"',
          "Hash: #first",
          "Fragment: first",
          "Request target: /path?a=1&a=2",
          "",
          "[Comparison URL]",
          "Input: https://example.com/path?a=1&a=2#second",
          "Serialized: https://example.com/path?a=1&a=2#second",
          "Protocol: https:",
          "Origin: https://example.com",
          "Hostname: example.com",
          "Host: example.com",
          "Port: (default)",
          "Pathname: /path",
          "Search: ?a=1&a=2",
          "Query parameters: 2",
          '  1. "a" = "1"',
          '  2. "a" = "2"',
          "Hash: #second",
          "Fragment: second",
          "Request target: /path?a=1&a=2",
          "",
          "[Comparison]",
          "Same canonical URL: no",
          "Same resource without fragment: yes",
          "Same origin: yes",
          "",
        ].join("\n"),
      );
    }
  });
});
