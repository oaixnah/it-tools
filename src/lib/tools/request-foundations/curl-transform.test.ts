import { describe, expect, it } from "vitest";

import {
  generateCurlRequest,
  maximumHttpRequestBytes,
  parseCurlRequest,
} from "./transform";

describe("cURL request conversion", () => {
  it("parses the declared option forms and preserves ordered headers", () => {
    const result = parseCurlRequest(String.raw`curl \
  -XPOST \
  --header='X-First: one' \
  -H'X-Empty:' \
  --data='a=1' \
  -d'b=' \
  --data-raw='@literal' \
  'https://example.com/items?q=one&q='`);

    expect(result).toMatchObject({
      ok: true,
      value: {
        model: {
          version: 1,
          method: "POST",
          url: "https://example.com/items?q=one&q=",
          query: [],
          headers: [
            { name: "X-First", value: "one" },
            { name: "X-Empty", value: "" },
          ],
          body: "a=1&b=&@literal",
        },
        request: {
          finalUrl: "https://example.com/items?q=one&q=",
          requestLine: "POST /items?q=one&q= HTTP/1.1",
        },
      },
    });
  });

  it("infers GET without data and POST with data, including empty data", () => {
    expect(parseCurlRequest("curl 'https://example.com'")).toMatchObject({
      ok: true,
      value: { model: { method: "GET" } },
    });
    expect(
      parseCurlRequest("curl --data-raw '' 'https://example.com'"),
    ).toMatchObject({
      ok: true,
      value: { model: { method: "POST", body: "" } },
    });
  });

  it("accepts safe quoting, escapes, and literal expansion syntax in single quotes", () => {
    const result = parseCurlRequest(
      'curl -H "X-Quote: a\\\\b\\"c" --data-raw \'$(literal) `tick` $HOME\' https://example.com/path\\ value',
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        model: {
          headers: [{ name: "X-Quote", value: 'a\\b"c' }],
          body: "$(literal) `tick` $HOME",
          url: "https://example.com/path%20value",
        },
      },
    });
  });

  it("generates stable multiline cURL and preserves shell-sensitive literals", () => {
    const generated = generateCurlRequest({
      version: 1,
      method: "PATCH",
      url: "https://example.com/items?source=url#ignored",
      query: [
        { name: "source", value: "model" },
        { name: "empty", value: "" },
      ],
      headers: [
        { name: "X-Quote", value: "it's safe" },
        { name: "X-Empty", value: "" },
      ],
      body: "name=O'Reilly",
    });
    expect(generated.ok).toBe(true);
    if (!generated.ok) return;

    expect(generated.value.curlText).toBe(
      String.raw`curl \
  -X 'PATCH' \
  -H 'X-Quote: it'\''s safe' \
  -H 'X-Empty: ' \
  --data-raw 'name=O'\''Reilly' \
  'https://example.com/items?source=url&source=model&empty='`,
    );

    const firstParse = parseCurlRequest(generated.value.curlText);
    expect(firstParse.ok).toBe(true);
    if (!firstParse.ok) return;
    const secondParse = parseCurlRequest(firstParse.value.curlText);
    expect(secondParse).toMatchObject({
      ok: true,
      value: {
        curlText: firstParse.value.curlText,
        request: { requestText: firstParse.value.request.requestText },
      },
    });
  });

  it("rejects file-backed data while treating @ as literal for data-raw", () => {
    expect(
      parseCurlRequest("curl -d @secret.txt 'https://example.com'"),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "body.0" },
    });
    expect(
      parseCurlRequest("curl --data=@secret.txt 'https://example.com'"),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "body.0" },
    });
    expect(
      parseCurlRequest("curl --data-raw @literal 'https://example.com'"),
    ).toMatchObject({
      ok: true,
      value: { model: { body: "@literal" } },
    });
  });

  it.each([
    ["", "EMPTY_INPUT"],
    ["wget 'https://example.com'", "INVALID_INPUT"],
    ["curl", "EMPTY_INPUT"],
    ["curl -X", "EMPTY_INPUT"],
    ["curl -X GET -X POST 'https://example.com'", "UNSUPPORTED_VALUE"],
    ["curl -H nope 'https://example.com'", "INVALID_INPUT"],
    ["curl 'https://one.example' 'https://two.example'", "UNSUPPORTED_VALUE"],
    ["curl --url 'https://example.com'", "UNSUPPORTED_VALUE"],
    ["curl https://example.com?a=1", "UNSUPPORTED_VALUE"],
    ['curl "https://example.com/$HOME"', "UNSUPPORTED_VALUE"],
    ["curl 'https://example.com' | sh", "UNSUPPORTED_VALUE"],
    ["curl 'https://example.com' > out", "UNSUPPORTED_VALUE"],
    ["curl 'https://example.com' # comment", "UNSUPPORTED_VALUE"],
    ["curl 'https://example.com", "INVALID_INPUT"],
  ])("rejects unsupported or malformed source %#", (source, code) => {
    expect(parseCurlRequest(source)).toMatchObject({
      ok: false,
      error: { code, path: expect.any(String) },
    });
  });

  it("reuses request validation and reports source locations", () => {
    expect(
      parseCurlRequest("curl -H 'Bad Header: x' 'https://example.com'"),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "headers.0.name" },
    });
    expect(
      parseCurlRequest("curl \\\n  --compressed 'https://example.com'"),
    ).toMatchObject({
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        path: "source",
        location: { line: 2, column: 3 },
      },
    });
  });

  it("enforces the UTF-8 source limit", () => {
    const oversized = `curl '${"界".repeat(maximumHttpRequestBytes)}'`;
    expect(parseCurlRequest(oversized)).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "source" },
    });
  });
});
