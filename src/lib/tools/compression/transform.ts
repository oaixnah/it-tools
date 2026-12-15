import brotliPromise from "brotli-wasm";
import {
  Deflate,
  Gunzip,
  Gzip,
  Inflate,
  Unzlib,
  Zlib,
  type FlateStreamHandler,
} from "fflate";

import {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  hexToBytes,
} from "../binary";
import { adler32, crc32 } from "@/lib/tools/checksums";
import type { ToolExecutionResult } from "../types";
import {
  maxCompressionInputBytes,
  maxCompressionOutputBytes,
  type CompressionBinaryEncoding,
  type CompressionFormat,
  type CompressionRequest,
  type CompressionResponse,
} from "./types";

const inputChunkBytes = 64 * 1024;
const outputChunkBytes = 64 * 1024;
const textEncoder = new TextEncoder();

type ErrorCode =
  "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR";

function failure(code: ErrorCode, message: string): ToolExecutionResult<never> {
  return { ok: false, error: { code, message } };
}

class ChunkCollector {
  private readonly chunks: Uint8Array[] = [];
  private size = 0;

  push(chunk: Uint8Array) {
    if (!chunk.byteLength) return;
    this.size += chunk.byteLength;
    if (this.size > maxCompressionOutputBytes) {
      throw new Error("Expanded output is limited to 50 MiB.");
    }
    this.chunks.push(new Uint8Array(chunk));
  }

  finish() {
    const output = new Uint8Array(this.size);
    let offset = 0;
    for (const chunk of this.chunks) {
      output.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return output;
  }
}

function validateInput(bytes: Uint8Array, allowEmpty: boolean) {
  if (!allowEmpty && bytes.byteLength === 0) {
    throw new Error("Compressed input is required.");
  }
  if (bytes.byteLength > maxCompressionInputBytes) {
    throw new Error("Input is limited to 5 MiB.");
  }
  return new Uint8Array(bytes);
}

function compressionInput(
  request: Extract<CompressionRequest, { operation: "compress" }>,
) {
  if (request.inputMode === "text") {
    return validateInput(textEncoder.encode(request.text ?? ""), true);
  }
  if (!request.bytes) throw new Error("A file input is required.");
  return validateInput(request.bytes, true);
}

function binaryInput(
  encoding: CompressionBinaryEncoding,
  binaryText?: string,
  bytes?: Uint8Array,
) {
  const value =
    encoding === "file"
      ? bytes
      : encoding === "hex"
        ? hexToBytes(binaryText ?? "")
        : base64ToBytes(binaryText ?? "");
  if (!value) throw new Error("Compressed input is required.");
  return validateInput(value, false);
}

function validateLevel(format: CompressionFormat, level: number) {
  const minimum = format === "brotli" ? 1 : 0;
  const maximum = format === "brotli" ? 11 : 9;
  if (!Number.isInteger(level) || level < minimum || level > maximum) {
    throw new Error(
      `${format === "brotli" ? "Brotli quality" : "Compression level"} must be an integer from ${minimum} to ${maximum}.`,
    );
  }
  return level;
}

function validateContainer(format: CompressionFormat, input: Uint8Array) {
  if (format === "gzip") {
    if (
      input.byteLength < 18 ||
      input[0] !== 0x1f ||
      input[1] !== 0x8b ||
      input[2] !== 8
    ) {
      throw new Error("Input is not a valid Gzip stream.");
    }
  } else if (format === "zlib") {
    const header = ((input[0] ?? 0) << 8) | (input[1] ?? 0);
    if (
      input.byteLength < 6 ||
      (input[0] & 0x0f) !== 8 ||
      input[0] >> 4 > 7 ||
      header % 31 !== 0
    ) {
      throw new Error("Input is not a valid zlib stream.");
    }
  }
}

function u32le(bytes: Uint8Array, offset: number) {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function u32be(bytes: Uint8Array, offset: number) {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function validateDecompressedIntegrity(
  format: Exclude<CompressionFormat, "brotli">,
  input: Uint8Array,
  output: Uint8Array,
) {
  if (format === "gzip") {
    if (input.byteLength < 18)
      throw new Error("Input is not a valid Gzip stream.");
    const declaredBytes = u32le(input, input.byteLength - 4);
    const lastMember =
      declaredBytes <= output.byteLength
        ? output.subarray(output.byteLength - declaredBytes)
        : null;
    if (
      !lastMember ||
      crc32(lastMember) !== u32le(input, input.byteLength - 8)
    ) {
      throw new Error("Gzip checksum validation failed.");
    }
  } else if (format === "zlib") {
    if (input.byteLength < 6)
      throw new Error("Input is not a valid zlib stream.");
    if (adler32(output) !== u32be(input, input.byteLength - 4)) {
      throw new Error("Zlib checksum validation failed.");
    }
  }
}

function runFflate(
  format: Exclude<CompressionFormat, "brotli">,
  operation: "compress" | "decompress",
  input: Uint8Array,
  level?: number,
) {
  const collector = new ChunkCollector();
  const ondata: FlateStreamHandler = (chunk) => collector.push(chunk);
  const stream =
    operation === "compress"
      ? format === "gzip"
        ? new Gzip({ level: level as 0, mtime: 0 }, ondata)
        : format === "zlib"
          ? new Zlib({ level: level as 0 }, ondata)
          : new Deflate({ level: level as 0 }, ondata)
      : format === "gzip"
        ? new Gunzip(ondata)
        : format === "zlib"
          ? new Unzlib(ondata)
          : new Inflate(ondata);

  if (input.byteLength === 0) {
    stream.push(input, true);
  } else {
    for (let offset = 0; offset < input.byteLength; offset += inputChunkBytes) {
      const end = Math.min(input.byteLength, offset + inputChunkBytes);
      stream.push(input.subarray(offset, end), end === input.byteLength);
    }
  }
  return collector.finish();
}

async function runBrotli(
  operation: "compress" | "decompress",
  input: Uint8Array,
  level?: number,
) {
  const brotli = await brotliPromise;
  const collector = new ChunkCollector();
  if (operation === "compress") {
    const stream = new brotli.CompressStream(level);
    try {
      for (
        let offset = 0;
        offset < input.byteLength;
        offset += inputChunkBytes
      ) {
        const chunk = input.subarray(
          offset,
          Math.min(input.byteLength, offset + inputChunkBytes),
        );
        let consumed = 0;
        let code: number;
        do {
          const result = stream.compress(
            chunk.subarray(consumed),
            outputChunkBytes,
          );
          try {
            collector.push(result.buf);
            consumed += result.input_offset;
            code = result.code;
          } finally {
            result.free();
          }
        } while (code === brotli.BrotliStreamResultCode.NeedsMoreOutput);
        if (code !== brotli.BrotliStreamResultCode.NeedsMoreInput) {
          throw new Error("Brotli compression did not consume the input.");
        }
      }
      let code: number;
      do {
        const result = stream.compress(undefined, outputChunkBytes);
        try {
          collector.push(result.buf);
          code = result.code;
        } finally {
          result.free();
        }
      } while (code === brotli.BrotliStreamResultCode.NeedsMoreOutput);
      if (code !== brotli.BrotliStreamResultCode.ResultSuccess) {
        throw new Error("Brotli compression could not finish the stream.");
      }
    } finally {
      stream.free();
    }
    return collector.finish();
  }

  const stream = new brotli.DecompressStream();
  let complete = false;
  try {
    for (let offset = 0; offset < input.byteLength; offset += inputChunkBytes) {
      const chunk = input.subarray(
        offset,
        Math.min(input.byteLength, offset + inputChunkBytes),
      );
      let consumed = 0;
      let code: number;
      do {
        const result = stream.decompress(
          chunk.subarray(consumed),
          outputChunkBytes,
        );
        try {
          collector.push(result.buf);
          consumed += result.input_offset;
          code = result.code;
        } finally {
          result.free();
        }
      } while (code === brotli.BrotliStreamResultCode.NeedsMoreOutput);
      if (code === brotli.BrotliStreamResultCode.ResultSuccess) {
        if (
          consumed !== chunk.byteLength ||
          offset + chunk.byteLength !== input.byteLength
        ) {
          throw new Error("Brotli input contains trailing bytes.");
        }
        complete = true;
      } else if (code !== brotli.BrotliStreamResultCode.NeedsMoreInput) {
        throw new Error("Brotli decompression failed.");
      }
    }
  } finally {
    stream.free();
  }
  if (!complete) throw new Error("Brotli input is truncated.");
  return collector.finish();
}

function strictUtf8(bytes: Uint8Array) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

const suffixes: Record<CompressionFormat, string> = {
  gzip: ".gz",
  zlib: ".zlib",
  "deflate-raw": ".deflate",
  brotli: ".br",
};

function safeName(value?: string) {
  return value?.split(/[\\/]/).pop()?.trim() || "data";
}

function outputName(
  operation: "compress" | "decompress",
  format: CompressionFormat,
  sourceName?: string,
) {
  const name = safeName(sourceName);
  const suffix = suffixes[format];
  if (operation === "compress") return `${name}${suffix}`;
  if (name.toLowerCase().endsWith(suffix)) {
    return name.slice(0, -suffix.length) || "data";
  }
  return `${name}.decompressed`;
}

export async function executeCompression(
  request: CompressionRequest,
): Promise<ToolExecutionResult<CompressionResponse>> {
  try {
    const input =
      request.operation === "compress"
        ? compressionInput(request)
        : binaryInput(request.encoding, request.binaryText, request.bytes);
    const level =
      request.operation === "compress"
        ? validateLevel(request.format, request.level)
        : undefined;
    if (request.operation === "decompress") {
      validateContainer(request.format, input);
    }
    const bytes =
      request.format === "brotli"
        ? await runBrotli(request.operation, input, level)
        : runFflate(request.format, request.operation, input, level);
    if (request.operation === "decompress" && request.format !== "brotli") {
      validateDecompressedIntegrity(request.format, input, bytes);
    }
    const text =
      request.operation === "decompress" ? strictUtf8(bytes) : undefined;
    const warnings =
      request.operation === "compress" && bytes.byteLength > input.byteLength
        ? ["Compressed output is larger than the input."]
        : [];
    return {
      ok: true,
      value: {
        operation: request.operation,
        format: request.format,
        bytes,
        text,
        isUtf8: text !== undefined,
        hex: bytesToHex(bytes),
        base64: bytesToBase64(bytes),
        fileName: outputName(
          request.operation,
          request.format,
          request.sourceName ??
            (request.operation === "compress" && request.inputMode === "text"
              ? "data.txt"
              : undefined),
        ),
        mimeType:
          request.operation === "compress" && request.format === "gzip"
            ? "application/gzip"
            : "application/octet-stream",
        warnings,
        stats: {
          inputBytes: input.byteLength,
          outputBytes: bytes.byteLength,
          ratio: input.byteLength ? bytes.byteLength / input.byteLength : null,
        },
      },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Compression failed.";
    if (/limited|limit|too large|exceeds/i.test(message)) {
      return failure("LIMIT_EXCEEDED", message);
    }
    if (/required/i.test(message)) return failure("EMPTY_INPUT", message);
    if (
      /invalid|not a valid|must be|truncated|trailing|failed|consume|finish|unexpected|checksum|header|block|distance/i.test(
        message,
      )
    ) {
      return failure("INVALID_INPUT", message);
    }
    return failure("INTERNAL_ERROR", message);
  }
}

export function compressionBytesToSnapshot(bytes: Uint8Array) {
  return bytesToBase64(bytes);
}

export function compressionBytesFromSnapshot(value: string) {
  return base64ToBytes(value);
}
