import { describe, expect, it } from "vitest";

import { executeEncoding } from "./transform";
import { maxBase58InputBytes, maxEncodingInputBytes } from "./types";

function valueOf(request: Parameters<typeof executeEncoding>[0]) {
  const result = executeEncoding(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("base encodings", () => {
  it.each([
    ["base64", "5L2g5aW9IPCfmIA="],
    ["base64url", "5L2g5aW9IPCfmIA"],
    ["hex", "e4bda0e5a5bd20f09f9880"],
    [
      "binary",
      "11100100 10111101 10100000 11100101 10100101 10111101 00100000 11110000 10011111 10011000 10000000",
    ],
  ] as const)("round-trips UTF-8 through %s", (codec, encoded) => {
    const output = valueOf({
      kind: "base",
      operation: "encode",
      codec,
      text: "你好 😀",
    });
    expect(output.kind === "base" && output.text).toBe(encoded);

    const decoded = valueOf({
      kind: "base",
      operation: "decode",
      codec,
      text: encoded,
    });
    expect(decoded.kind === "base" && decoded.text).toBe("你好 😀");
  });

  it("encodes arbitrary bytes and exposes binary decoded output", () => {
    const bytes = Uint8Array.from([0, 255, 16]);
    const encoded = valueOf({
      kind: "base",
      operation: "encode",
      codec: "base64",
      bytes,
      sourceName: "sample.bin",
    });
    expect(encoded.kind === "base" && encoded.text).toBe("AP8Q");

    const decoded = valueOf({
      kind: "base",
      operation: "decode",
      codec: "base64",
      text: "AP8Q",
    });
    expect(decoded).toMatchObject({
      kind: "base",
      binary: true,
      fileName: "decoded.bin",
    });
    if (decoded.kind === "base")
      expect([...decoded.bytes!]).toEqual([...bytes]);
  });

  it("uses strict Base64 validation and explicit compatibility", () => {
    const strict = executeEncoding({
      kind: "base",
      operation: "decode",
      codec: "base64",
      text: "SGVsbG8",
    });
    expect(!strict.ok && strict.error.code).toBe("INVALID_INPUT");

    const compatible = valueOf({
      kind: "base",
      operation: "decode",
      codec: "base64",
      text: "SGVs\n bG8",
      compatible: true,
    });
    expect(compatible.kind === "base" && compatible.text).toBe("Hello");
    expect(compatible.warnings).toHaveLength(2);
  });

  it("validates complete Hex, Binary, and ASCII bytes", () => {
    for (const [codec, text] of [
      ["hex", "abc"],
      ["binary", "101"],
      ["ascii", "65 255"],
    ] as const) {
      const result = executeEncoding({
        kind: "base",
        operation: "decode",
        codec,
        text,
      });
      expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
    }
    const ascii = valueOf({
      kind: "base",
      operation: "encode",
      codec: "ascii",
      text: "ABC",
    });
    expect(ascii.kind === "base" && ascii.text).toBe("65 66 67");
  });

  it.each([
    ["f", "MY======"],
    ["fo", "MZXQ===="],
    ["foo", "MZXW6==="],
    ["foob", "MZXW6YQ="],
    ["fooba", "MZXW6YTB"],
    ["foobar", "MZXW6YTBOI======"],
  ])("matches the RFC 4648 Base32 vector for %s", (text, encoded) => {
    const output = valueOf({
      kind: "base",
      operation: "encode",
      codec: "base32",
      text,
    });
    expect(output.kind === "base" && output.text).toBe(encoded);
    const decoded = valueOf({
      kind: "base",
      operation: "decode",
      codec: "base32",
      text: encoded,
    });
    expect(decoded.kind === "base" && decoded.text).toBe(text);
  });

  it("enforces canonical Base32 padding and pad bits with explicit compatibility", () => {
    for (const text of ["my======", "MY", "MZ======"]) {
      const result = executeEncoding({
        kind: "base",
        operation: "decode",
        codec: "base32",
        text,
      });
      expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
    }
    const compatible = valueOf({
      kind: "base",
      operation: "decode",
      codec: "base32",
      text: "m y",
      compatible: true,
    });
    expect(compatible.kind === "base" && compatible.text).toBe("f");
    expect(compatible.warnings).toHaveLength(3);
  });

  it("round-trips Bitcoin Base58 and preserves leading zero bytes", () => {
    const hello = valueOf({
      kind: "base",
      operation: "encode",
      codec: "base58",
      text: "Hello World",
    });
    expect(hello.kind === "base" && hello.text).toBe("JxF12TrwUP45BMd");
    const bytes = Uint8Array.from([0, 0, 1, 2, 255]);
    const encoded = valueOf({
      kind: "base",
      operation: "encode",
      codec: "base58",
      bytes,
    });
    const decoded = valueOf({
      kind: "base",
      operation: "decode",
      codec: "base58",
      text: encoded.kind === "base" ? encoded.text : "",
    });
    expect(decoded.kind === "base" && [...decoded.bytes!]).toEqual([...bytes]);
  });

  it("rejects invalid and oversized Base58 input", () => {
    const invalid = executeEncoding({
      kind: "base",
      operation: "decode",
      codec: "base58",
      text: "0OIl",
    });
    expect(!invalid.ok && invalid.error.code).toBe("INVALID_INPUT");
    const large = executeEncoding({
      kind: "base",
      operation: "encode",
      codec: "base58",
      bytes: new Uint8Array(maxBase58InputBytes + 1),
    });
    expect(!large.ok && large.error.code).toBe("LIMIT_EXCEEDED");
  });
});

describe("mail encodings", () => {
  it("encodes UTF-8 and arbitrary bytes as canonical quoted-printable", () => {
    const text = valueOf({
      kind: "mail",
      operation: "encode",
      format: "quoted-printable",
      text: "Hello 世界 ",
    });
    expect(text.kind === "mail" && text.text).toBe(
      "Hello =E4=B8=96=E7=95=8C=20",
    );
    const binary = valueOf({
      kind: "mail",
      operation: "encode",
      format: "quoted-printable",
      bytes: Uint8Array.from([0, 255, 61]),
    });
    expect(binary.kind === "mail" && binary.text).toBe("=00=FF=3D");
  });

  it("wraps quoted-printable lines and round-trips binary output", () => {
    const encoded = valueOf({
      kind: "mail",
      operation: "encode",
      format: "quoted-printable",
      text: "a".repeat(80),
    });
    expect(
      encoded.kind === "mail" && encoded.text.split("\r\n")[0],
    ).toHaveLength(76);
    const decoded = valueOf({
      kind: "mail",
      operation: "decode",
      format: "quoted-printable",
      text: encoded.kind === "mail" ? encoded.text : "",
    });
    expect(decoded.kind === "mail" && decoded.text).toBe("a".repeat(80));
  });

  it("keeps strict quoted-printable syntax separate from compatibility mode", () => {
    for (const text of ["lower=3dcase", "soft=\nline", "trail \r\nnext"]) {
      const result = executeEncoding({
        kind: "mail",
        operation: "decode",
        format: "quoted-printable",
        text,
      });
      expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
    }
    const compatible = valueOf({
      kind: "mail",
      operation: "decode",
      format: "quoted-printable",
      text: "lower=3dcase=\nnext",
      compatible: true,
    });
    expect(compatible.kind === "mail" && compatible.text).toBe(
      "lower=casenext",
    );
    expect(compatible.warnings).toHaveLength(2);
  });

  it.each(["q", "b"] as const)(
    "round-trips MIME %s encoded-words",
    (mimeEncoding) => {
      const encoded = valueOf({
        kind: "mail",
        operation: "encode",
        format: "mime-header",
        text: "Hello 世界 😀".repeat(8),
        mimeEncoding,
      });
      expect(
        encoded.kind === "mail" &&
          encoded.text.split("\r\n ").every((word) => word.length <= 75),
      ).toBe(true);
      const decoded = valueOf({
        kind: "mail",
        operation: "decode",
        format: "mime-header",
        text: encoded.kind === "mail" ? encoded.text : "",
      });
      expect(decoded.kind === "mail" && decoded.text).toBe(
        "Hello 世界 😀".repeat(8),
      );
    },
  );

  it("decodes mixed charsets and collapses whitespace between adjacent words", () => {
    const decoded = valueOf({
      kind: "mail",
      operation: "decode",
      format: "mime-header",
      text: "Prefix =?UTF-8?Q?Hello_=E4=B8=96=E7=95=8C?= \r\n =?ISO-8859-1?Q?caf=E9?= suffix",
    });
    expect(decoded.kind === "mail" && decoded.text).toBe(
      "Prefix Hello 世界café suffix",
    );
    const unsupported = executeEncoding({
      kind: "mail",
      operation: "decode",
      format: "mime-header",
      text: "=?X-NOT-A-CHARSET?Q?hello?=",
    });
    expect(!unsupported.ok && unsupported.error.code).toBe("INVALID_INPUT");
  });
});

describe("URL and query strings", () => {
  it("encodes URI components and preserves malformed percent signs only in compatibility mode", () => {
    const encoded = valueOf({
      kind: "url",
      operation: "encode",
      mode: "component",
      text: "a b/你好",
    });
    expect(encoded.kind === "text" && encoded.text).toBe(
      "a%20b%2F%E4%BD%A0%E5%A5%BD",
    );

    const strict = executeEncoding({
      kind: "url",
      operation: "decode",
      mode: "component",
      text: "100% ready",
    });
    expect(!strict.ok && strict.error.code).toBe("INVALID_INPUT");
    const compatible = valueOf({
      kind: "url",
      operation: "decode",
      mode: "component",
      text: "100% ready",
      compatible: true,
    });
    expect(compatible.kind === "text" && compatible.text).toBe("100% ready");
    expect(compatible.warnings).toHaveLength(1);
  });

  it("parses full URLs while preserving duplicate and empty query entries", () => {
    const parsed = valueOf({
      kind: "query-parse",
      text: "https://example.test/?tag=a&tag=b+two&=empty#part",
    });
    expect(parsed.kind === "query" && parsed.entries).toEqual([
      { key: "tag", value: "a" },
      { key: "tag", value: "b two" },
      { key: "", value: "empty" },
    ]);
  });

  it("builds ordered query strings with standard form encoding", () => {
    const output = valueOf({
      kind: "query-build",
      entries: [
        { key: "q", value: "a b" },
        { key: "q", value: "你好" },
      ],
      includeQuestionMark: true,
    });
    expect(output.kind === "text" && output.text).toBe(
      "?q=a+b&q=%E4%BD%A0%E5%A5%BD",
    );
  });
});

describe("text escapes", () => {
  it("encodes minimal HTML and decodes full HTML5 named entities", () => {
    const escaped = valueOf({
      kind: "escape",
      operation: "escape",
      format: "html",
      text: `<p title="x">Tom & Jerry's 😀</p>`,
    });
    expect(escaped.kind === "text" && escaped.text).toContain(
      "&lt;p title=&quot;x&quot;&gt;",
    );
    const decoded = valueOf({
      kind: "escape",
      operation: "unescape",
      format: "html",
      text: "&CounterClockwiseContourIntegral; &copy;",
    });
    expect(decoded.kind === "text" && decoded.text).toBe("∳ ©");
  });

  it("supports code-point and surrogate-pair Unicode escapes", () => {
    const codePoint = valueOf({
      kind: "escape",
      operation: "escape",
      format: "unicode",
      text: "A😀",
    });
    expect(codePoint.kind === "text" && codePoint.text).toBe("A\\u{1F600}");
    const pairs = valueOf({
      kind: "escape",
      operation: "escape",
      format: "unicode",
      text: "😀",
      unicodeSurrogatePairs: true,
    });
    expect(pairs.kind === "text" && pairs.text).toBe("\\uD83D\\uDE00");
    const decoded = valueOf({
      kind: "escape",
      operation: "unescape",
      format: "unicode",
      text: "\\u4F60\\u597D \\u{1F600}",
    });
    expect(decoded.kind === "text" && decoded.text).toBe("你好 😀");
  });

  it("escapes JavaScript without evaluation and rejects octal or isolated surrogates", () => {
    const escaped = valueOf({
      kind: "escape",
      operation: "escape",
      format: "javascript",
      text: "line\n${value}",
      quote: "backtick",
      wrap: true,
    });
    expect(escaped.kind === "text" && escaped.text).toBe("`line\\n\\${value}`");
    const decoded = valueOf({
      kind: "escape",
      operation: "unescape",
      format: "javascript",
      text: '"line\\n\\u{1F600}"',
      quote: "double",
      wrap: true,
    });
    expect(decoded.kind === "text" && decoded.text).toBe("line\n😀");

    for (const text of ['"\\123"', '"\\uD800"']) {
      const result = executeEncoding({
        kind: "escape",
        operation: "unescape",
        format: "javascript",
        text,
        quote: "double",
        wrap: true,
      });
      expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
    }
  });

  it("rejects an isolated high surrogate at the end of the input", () => {
    const result = executeEncoding({
      kind: "escape",
      operation: "escape",
      format: "unicode",
      text: "a\uD800",
    });
    expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
  });

  it("rejects empty and oversized input", () => {
    const empty = executeEncoding({
      kind: "url",
      operation: "encode",
      mode: "uri",
      text: "",
    });
    expect(!empty.ok && empty.error.code).toBe("EMPTY_INPUT");
    const large = executeEncoding({
      kind: "escape",
      operation: "escape",
      format: "html",
      text: "a".repeat(maxEncodingInputBytes + 1),
    });
    expect(!large.ok && large.error.code).toBe("LIMIT_EXCEEDED");
  });
});
