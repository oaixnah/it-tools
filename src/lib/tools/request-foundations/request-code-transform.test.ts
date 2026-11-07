import { describe, expect, it } from "vitest";

import { generateRequestCode, maximumHttpRequestBytes } from "./transform";
import type { HttpRequestModel, RequestCodeTarget } from "./types";

const sample = {
  version: 1,
  method: "POST",
  url: "https://example.com/items?from=url#ignored",
  query: [
    { name: "from", value: "model" },
    { name: "empty", value: "" },
  ],
  headers: [
    { name: "Content-Type", value: "text/plain" },
    { name: "X-Trace", value: "one" },
  ],
  body: 'line 1\n"quoted" \\ 世界 😀',
} satisfies HttpRequestModel;

describe("request code generation", () => {
  it.each<[RequestCodeTarget, string]>([
    ["fetch", "fetch-request.js"],
    ["axios", "axios-request.js"],
    ["python", "request.py"],
    ["go", "request.go"],
    ["java", "RequestExample.java"],
  ])(
    "generates deterministic %s code from the normalized request",
    (target, fileName) => {
      const first = generateRequestCode(sample, target);
      const second = generateRequestCode(sample, target);

      expect(first).toEqual(second);
      expect(first).toMatchObject({
        ok: true,
        value: {
          target,
          request: {
            finalUrl: "https://example.com/items?from=url&from=model&empty=",
            model: { method: "POST" },
          },
          fileName,
          mimeType: "text/plain",
        },
      });
      if (!first.ok) return;
      expect(first.value.code).toMatchSnapshot();
    },
  );

  it.each([
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "HEAD",
    "OPTIONS",
    "PROPFIND",
  ])("preserves the %s method", (method) => {
    const result = generateRequestCode(
      {
        ...sample,
        method,
        headers: [],
        body: undefined,
      },
      "go",
    );
    expect(result.ok && result.value.code).toContain(
      `http.NewRequest("${method}"`,
    );
  });

  it("renders an empty Python header mapping", () => {
    const result = generateRequestCode(
      { ...sample, headers: [], body: undefined },
      "python",
    );
    expect(result.ok && result.value.code).toContain("headers = {}");
  });

  it("preserves absent and explicitly empty bodies", () => {
    const withoutBody = generateRequestCode(
      { ...sample, method: "DELETE", body: undefined },
      "fetch",
    );
    const emptyBody = generateRequestCode(
      { ...sample, method: "DELETE", body: "" },
      "fetch",
    );

    expect(withoutBody.ok && withoutBody.value.code).not.toContain("body:");
    expect(emptyBody.ok && emptyBody.value.code).toContain('body: ""');
  });

  it("uses additive header APIs for Go and Java", () => {
    const repeated = {
      ...sample,
      headers: [
        { name: "X-Test", value: "one" },
        { name: "x-test", value: "" },
      ],
    };
    const go = generateRequestCode(repeated, "go");
    const java = generateRequestCode(repeated, "java");

    expect(go.ok && go.value.code).toContain(
      'request.Header.Add("x-test", "")',
    );
    expect(java.ok && java.value.code).toContain(
      'builder.header("x-test", "");',
    );
  });

  it.each<RequestCodeTarget>(["fetch", "axios", "python"])(
    "rejects repeated case-insensitive headers for %s",
    (target) => {
      expect(
        generateRequestCode(
          {
            ...sample,
            headers: [
              { name: "X-Test", value: "one" },
              { name: "x-test", value: "two" },
            ],
          },
          target,
        ),
      ).toMatchObject({
        ok: false,
        error: {
          code: "UNSUPPORTED_VALUE",
          path: "headers.1.name",
        },
      });
    },
  );

  it("rejects Fetch methods, bodies, and forbidden headers", () => {
    expect(
      generateRequestCode({ ...sample, method: "GET" }, "fetch"),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "body" },
    });
    expect(
      generateRequestCode(
        { ...sample, method: "TRACE", body: undefined },
        "fetch",
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "method" },
    });
    expect(
      generateRequestCode(
        {
          ...sample,
          headers: [{ name: "Sec-Fetch-Site", value: "same-origin" }],
        },
        "fetch",
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "headers.0.name" },
    });
  });

  it("handles Go Host specially and rejects controlled transport headers", () => {
    const host = generateRequestCode(
      { ...sample, headers: [{ name: "Host", value: "api.example.test" }] },
      "go",
    );
    expect(host.ok && host.value.code).toContain(
      'request.Host = "api.example.test"',
    );
    expect(
      generateRequestCode(
        {
          ...sample,
          headers: [
            { name: "Host", value: "one.example" },
            { name: "host", value: "two.example" },
          ],
        },
        "go",
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "headers.1.name" },
    });
    expect(
      generateRequestCode(
        {
          ...sample,
          headers: [{ name: "Transfer-Encoding", value: "chunked" }],
        },
        "go",
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "headers.0.name" },
    });
  });

  it("rejects Java restricted headers", () => {
    expect(
      generateRequestCode(
        { ...sample, headers: [{ name: "Content-Length", value: "10" }] },
        "java",
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "headers.0.name" },
    });
  });

  it("escapes line separators and supplementary Unicode per language", () => {
    const input = {
      ...sample,
      body: "before\u2028after 😀\u0001",
    };
    const fetch = generateRequestCode(input, "fetch");
    const python = generateRequestCode(input, "python");
    const java = generateRequestCode(input, "java");

    expect(fetch.ok && fetch.value.code).toContain(
      String.raw`before\u2028after`,
    );
    expect(python.ok && python.value.code).toContain(String.raw`\U0001f600`);
    expect(java.ok && java.value.code).toContain("Character.toString(0x2028)");
  });

  it("reuses shared input and size validation", () => {
    expect(
      generateRequestCode({ ...sample, url: "not a URL" }, "go"),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "url" },
    });
    expect(
      generateRequestCode(
        { ...sample, body: "x".repeat(maximumHttpRequestBytes) },
        "java",
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "body" },
    });
  });

  it("rejects unknown targets without generating code", () => {
    expect(
      generateRequestCode(sample, "ruby" as RequestCodeTarget),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "target" },
    });
  });
});
