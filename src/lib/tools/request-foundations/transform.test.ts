import { describe, expect, it } from "vitest";

import {
  buildHttpRequest,
  inspectAndCompareUrls,
  inspectHttpUrl,
  maximumHttpRequestBytes,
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

describe("HTTP request builder", () => {
  it("builds deterministic HTTP/1.1 text and appends structured query values", () => {
    const input = {
      version: 1 as const,
      method: "POST",
      url: "https://example.com:8443/api?source=url&empty=#fragment",
      query: [
        { name: "source", value: "form" },
        { name: "blank", value: "" },
        { name: "unicode", value: "✓ space" },
      ],
      headers: [
        { name: "X-Trace", value: "one" },
        { name: "X-Trace", value: "two" },
      ],
      body: "hello\n世界",
    };

    const first = buildHttpRequest(input);
    const second = buildHttpRequest(input);
    expect(first).toEqual(second);
    expect(first).toEqual({
      ok: true,
      value: {
        model: {
          ...input,
          url: "https://example.com:8443/api?source=url&empty=#fragment",
        },
        finalUrl:
          "https://example.com:8443/api?source=url&empty=&source=form&blank=&unicode=%E2%9C%93+space",
        requestTarget:
          "/api?source=url&empty=&source=form&blank=&unicode=%E2%9C%93+space",
        requestLine:
          "POST /api?source=url&empty=&source=form&blank=&unicode=%E2%9C%93+space HTTP/1.1",
        effectiveHeaders: [
          { name: "Host", value: "example.com:8443" },
          { name: "X-Trace", value: "one" },
          { name: "X-Trace", value: "two" },
        ],
        headerSection: "Host: example.com:8443\r\nX-Trace: one\r\nX-Trace: two",
        requestText:
          "POST /api?source=url&empty=&source=form&blank=&unicode=%E2%9C%93+space HTTP/1.1\r\nHost: example.com:8443\r\nX-Trace: one\r\nX-Trace: two\r\n\r\nhello\n世界",
      },
    });
  });

  it("supports custom case-sensitive methods and preserves an explicit Host", () => {
    const result = buildHttpRequest({
      version: 1,
      method: "  PROPFIND  ",
      url: "http://[2001:db8::1]:8080/resource",
      query: [],
      headers: [
        { name: "host", value: "virtual.example" },
        { name: "X-Empty", value: "" },
      ],
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        model: { method: "PROPFIND" },
        finalUrl: "http://[2001:db8::1]:8080/resource",
        effectiveHeaders: [
          { name: "host", value: "virtual.example" },
          { name: "X-Empty", value: "" },
        ],
        requestText:
          "PROPFIND /resource HTTP/1.1\r\nhost: virtual.example\r\nX-Empty: \r\n\r\n",
      },
    });
  });

  it.each([
    [
      {
        version: 1,
        method: "",
        url: "https://example.com",
        query: [],
        headers: [],
      },
      "EMPTY_INPUT",
      "method",
    ],
    [
      {
        version: 1,
        method: "BAD METHOD",
        url: "https://example.com",
        query: [],
        headers: [],
      },
      "INVALID_INPUT",
      "method",
    ],
    [
      {
        version: 1,
        method: "GET",
        url: "https://user@example.com",
        query: [],
        headers: [],
      },
      "UNSUPPORTED_VALUE",
      "url",
    ],
    [
      {
        version: 1,
        method: "GET",
        url: "https://example.com",
        query: [],
        headers: [{ name: "Bad Header", value: "x" }],
      },
      "INVALID_INPUT",
      "headers.0.name",
    ],
    [
      {
        version: 1,
        method: "GET",
        url: "https://example.com",
        query: [],
        headers: [{ name: "X-Test", value: "one\r\ntwo" }],
      },
      "INVALID_INPUT",
      "headers.0.value",
    ],
  ])("rejects invalid request input", (input, code, path) => {
    expect(buildHttpRequest(input as never)).toMatchObject({
      ok: false,
      error: { code, path },
    });
  });

  it("preserves explicitly empty bodies and allows bodies on GET", () => {
    const empty = buildHttpRequest({
      version: 1,
      method: "GET",
      url: "https://example.com",
      query: [],
      headers: [],
      body: "",
    });
    expect(empty).toMatchObject({
      ok: true,
      value: {
        model: {
          version: 1,
          method: "GET",
          url: "https://example.com/",
          query: [],
          headers: [],
          body: "",
        },
        requestText: "GET / HTTP/1.1\r\nHost: example.com\r\n\r\n",
      },
    });
  });

  it("enforces the URL and complete request UTF-8 byte limits", () => {
    const oversizedUrl = buildHttpRequest({
      version: 1,
      method: "GET",
      url: `https://example.com/${"a".repeat(maximumRequestUrlBytes)}`,
      query: [],
      headers: [],
    });
    expect(oversizedUrl).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "url" },
    });

    const baseRequest = buildHttpRequest({
      version: 1,
      method: "POST",
      url: "https://example.com",
      query: [],
      headers: [],
    });
    if (!baseRequest.ok) throw new Error("Expected the base request to build.");
    const remaining =
      maximumHttpRequestBytes -
      new TextEncoder().encode(baseRequest.value.requestText).byteLength;
    expect(
      buildHttpRequest({
        version: 1,
        method: "POST",
        url: "https://example.com",
        query: [],
        headers: [],
        body: "a".repeat(remaining),
      }).ok,
    ).toBe(true);
    const oversizedRequest = buildHttpRequest({
      version: 1,
      method: "POST",
      url: "https://example.com",
      query: [],
      headers: [],
      body: `${"a".repeat(remaining)}界`,
    });
    expect(oversizedRequest).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "body" },
    });
  });
});
