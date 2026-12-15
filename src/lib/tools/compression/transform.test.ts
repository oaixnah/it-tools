import {
  brotliCompressSync,
  brotliDecompressSync,
  deflateRawSync,
  deflateSync,
  gunzipSync,
  gzipSync,
  inflateRawSync,
  inflateSync,
} from "node:zlib";
import { describe, expect, it } from "vitest";

import { bytesToBase64, bytesToHex } from "../binary";
import { executeCompression } from "./transform";
import {
  maxCompressionInputBytes,
  maxCompressionOutputBytes,
  type CompressionFormat,
} from "./types";

const source = new TextEncoder().encode("Hello, 世界! ".repeat(80));

async function compress(format: CompressionFormat, bytes = source) {
  const result = await executeCompression({
    operation: "compress",
    format,
    level: format === "brotli" ? 5 : 6,
    inputMode: "file",
    bytes,
    sourceName: "sample.txt",
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("compression transforms", () => {
  it.each([
    ["gzip", gunzipSync],
    ["zlib", inflateSync],
    ["deflate-raw", inflateRawSync],
    ["brotli", brotliDecompressSync],
  ] as const)("produces interoperable %s output", async (format, decode) => {
    const result = await compress(format);
    expect([...new Uint8Array(decode(result.bytes))]).toEqual([...source]);
    expect(result.hex).toBe(bytesToHex(result.bytes));
    expect(result.base64).toBe(bytesToBase64(result.bytes));
    expect(result.fileName).toMatch(
      format === "gzip"
        ? /\.gz$/
        : format === "zlib"
          ? /\.zlib$/
          : format === "deflate-raw"
            ? /\.deflate$/
            : /\.br$/,
    );
  });

  it.each([
    ["gzip", gzipSync(source)],
    ["zlib", deflateSync(source)],
    ["deflate-raw", deflateRawSync(source)],
    ["brotli", brotliCompressSync(source)],
  ] as const)("decompresses independent %s vectors", async (format, bytes) => {
    const result = await executeCompression({
      operation: "decompress",
      format,
      encoding: "base64",
      binaryText: bytesToBase64(bytes),
      sourceName: `sample${
        format === "gzip"
          ? ".gz"
          : format === "zlib"
            ? ".zlib"
            : format === "deflate-raw"
              ? ".deflate"
              : ".br"
      }`,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    expect([...result.value.bytes]).toEqual([...source]);
    expect(result.value.text).toBe(new TextDecoder().decode(source));
    expect(result.value.fileName).toBe("sample");
  });

  it("validates Gzip/zlib trailers and concatenates multi-member Gzip", async () => {
    const gzip = gzipSync(source);
    const badGzip = gzip.slice();
    badGzip[badGzip.length - 8] ^= 1;
    const gzipResult = await executeCompression({
      operation: "decompress",
      format: "gzip",
      encoding: "file",
      bytes: badGzip,
    });
    expect(gzipResult).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });

    const zlib = deflateSync(source);
    const badZlib = zlib.slice();
    badZlib[badZlib.length - 1] ^= 1;
    const zlibResult = await executeCompression({
      operation: "decompress",
      format: "zlib",
      encoding: "file",
      bytes: badZlib,
    });
    expect(zlibResult).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });

    const encoder = new TextEncoder();
    const first = gzipSync(encoder.encode("a"));
    const second = gzipSync(encoder.encode("b"));
    const multi = new Uint8Array(first.byteLength + second.byteLength);
    multi.set(first);
    multi.set(second, first.byteLength);
    const multiResult = await executeCompression({
      operation: "decompress",
      format: "gzip",
      encoding: "file",
      bytes: multi,
    });
    expect(multiResult.ok).toBe(true);
    if (multiResult.ok) {
      expect(new TextDecoder().decode(multiResult.value.bytes)).toBe("ab");
    }
  });

  it("supports empty compression and zero-byte files", async () => {
    for (const format of ["gzip", "zlib", "deflate-raw", "brotli"] as const) {
      const result = await compress(format, new Uint8Array());
      expect(result.stats.inputBytes).toBe(0);
      expect(result.stats.ratio).toBeNull();
    }
  });

  it("preserves binary output when it is not valid UTF-8", async () => {
    const original = Uint8Array.from([0xff, 0x00, 0x80]);
    const compressed = gzipSync(original);
    const result = await executeCompression({
      operation: "decompress",
      format: "gzip",
      encoding: "hex",
      binaryText: bytesToHex(compressed),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    expect([...result.value.bytes]).toEqual([...original]);
    expect(result.value.isUtf8).toBe(false);
    expect(result.value.text).toBeUndefined();
  });

  it("rejects malformed data, wrong formats, and invalid levels", async () => {
    const malformed = await executeCompression({
      operation: "decompress",
      format: "gzip",
      encoding: "hex",
      binaryText: "010203",
    });
    expect(malformed).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });

    const wrongFormat = await executeCompression({
      operation: "decompress",
      format: "zlib",
      encoding: "file",
      bytes: gzipSync(source),
    });
    expect(wrongFormat).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });

    const invalidLevel = await executeCompression({
      operation: "compress",
      format: "brotli",
      level: 0,
      inputMode: "text",
      text: "test",
    });
    expect(invalidLevel).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
  });

  it("enforces input and expanded-output limits", async () => {
    const oversizedInput = await executeCompression({
      operation: "compress",
      format: "gzip",
      level: 6,
      inputMode: "file",
      bytes: new Uint8Array(maxCompressionInputBytes + 1),
    });
    expect(oversizedInput).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });

    const bomb = gzipSync(new Uint8Array(maxCompressionOutputBytes + 1), {
      level: 9,
    });
    const expanded = await executeCompression({
      operation: "decompress",
      format: "gzip",
      encoding: "file",
      bytes: bomb,
    });
    expect(expanded).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
  });
});
