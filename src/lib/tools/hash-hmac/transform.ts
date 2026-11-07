import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  hashAlgorithmCapabilities,
  isHashAlgorithm,
  isShaHashAlgorithm,
  supportsHashMode,
} from "./algorithms";
import type {
  HashCryptoDependencies,
  HashOutputEncoding,
  HashRequest,
  HashResult,
} from "./types";

export const hashTextByteLimit = 5 * 1024 * 1024;
export const hashFileByteLimit = 50 * 1024 * 1024;

function failure(
  code: "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<HashResult> {
  return { ok: false, error: { code, message, path } };
}

function encodeHex(bytes: Uint8Array) {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(
    "",
  );
}

export function encodeBase64(bytes: Uint8Array) {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    const combined = first * 65_536 + (second ?? 0) * 256 + (third ?? 0);
    output += alphabet[(combined >>> 18) & 63];
    output += alphabet[(combined >>> 12) & 63];
    output += second === undefined ? "=" : alphabet[(combined >>> 6) & 63];
    output += third === undefined ? "=" : alphabet[combined & 63];
  }
  return output;
}

function encodeDigest(bytes: Uint8Array, encoding: HashOutputEncoding) {
  if (encoding === "hex") return encodeHex(bytes);
  const base64 = encodeBase64(bytes);
  return encoding === "base64"
    ? base64
    : base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function decodeHex(value: string) {
  const normalized = value.replace(/\s/gu, "");
  if (
    normalized.length === 0 ||
    normalized.length % 2 !== 0 ||
    !/^[0-9a-f]+$/iu.test(normalized)
  ) {
    throw new Error("The Hex value is invalid.");
  }
  return Uint8Array.from({ length: normalized.length / 2 }, (_, index) =>
    Number.parseInt(normalized.slice(index * 2, index * 2 + 2), 16),
  );
}

function decodeBase64(value: string, urlSafe = false) {
  let normalized = value.replace(/\s/gu, "");
  if (urlSafe) {
    if (!/^[A-Za-z0-9_-]*={0,2}$/u.test(normalized)) {
      throw new Error("The Base64URL value is invalid.");
    }
    normalized = normalized.replaceAll("-", "+").replaceAll("_", "/");
  }
  if (
    normalized.length === 0 ||
    normalized.length % 4 === 1 ||
    !/^[A-Za-z0-9+/]*={0,2}$/u.test(normalized) ||
    normalized.slice(0, -2).includes("=")
  ) {
    throw new Error("The Base64 value is invalid.");
  }
  const unpadded = normalized.replace(/=+$/u, "");
  const providedPadding = normalized.length - unpadded.length;
  const remainder = unpadded.length % 4;
  const requiredPadding = remainder === 0 ? 0 : 4 - remainder;
  if (providedPadding > 0 && providedPadding !== requiredPadding) {
    throw new Error("The Base64 value is invalid.");
  }
  const padded = unpadded.padEnd(Math.ceil(unpadded.length / 4) * 4, "=");
  try {
    const decoded = globalThis.atob(padded);
    return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
  } catch {
    throw new Error("The Base64 value is invalid.");
  }
}

function decodeKey(request: HashRequest) {
  if (!request.key) throw new Error("An HMAC key is required.");
  if (request.key.encoding === "text") {
    const bytes = new TextEncoder().encode(request.key.value);
    if (bytes.length === 0) throw new Error("An HMAC key is required.");
    return bytes;
  }
  return request.key.encoding === "hex"
    ? decodeHex(request.key.value)
    : decodeBase64(request.key.value);
}

function decodeExpected(value: string, encoding: HashOutputEncoding) {
  if (encoding === "hex") return decodeHex(value);
  return decodeBase64(value, encoding === "base64url");
}

function equalBytes(left: Uint8Array, right: Uint8Array) {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}

function downloadName(request: HashRequest) {
  const algorithm = request.algorithm.toLowerCase().replace("-", "");
  const prefix = request.mode === "hmac" ? `hmac-${algorithm}` : algorithm;
  return `${prefix}.txt`;
}

export async function executeHashRequest(
  request: HashRequest,
  dependencies: HashCryptoDependencies = {},
): Promise<ToolExecutionResult<HashResult>> {
  if (!isHashAlgorithm(request.algorithm)) {
    return failure(
      "INVALID_INPUT",
      "The Hash algorithm is invalid.",
      "algorithm",
    );
  }
  if (!supportsHashMode(request.algorithm, request.mode)) {
    return failure(
      "INVALID_INPUT",
      `${request.algorithm} does not support HMAC mode.`,
      "algorithm",
    );
  }

  let input: Uint8Array<ArrayBuffer>;
  if (request.input.kind === "text") {
    input = new TextEncoder().encode(request.input.text);
    if (input.byteLength > hashTextByteLimit) {
      return failure(
        "LIMIT_EXCEEDED",
        "Text input is limited to 5 MiB.",
        "input",
      );
    }
  } else {
    if (!(request.input.bytes instanceof Uint8Array)) {
      return failure("INVALID_INPUT", "File bytes are invalid.", "input");
    }
    input = request.input.bytes;
    if (input.byteLength > hashFileByteLimit) {
      return failure(
        "LIMIT_EXCEEDED",
        "File input is limited to 50 MiB.",
        "input",
      );
    }
  }

  let key: Uint8Array<ArrayBuffer> | undefined;
  if (request.mode === "hmac") {
    try {
      key = decodeKey(request);
    } catch (error) {
      return failure(
        "INVALID_INPUT",
        error instanceof Error ? error.message : "The HMAC key is invalid.",
        "key",
      );
    }
  }

  let expected: Uint8Array | undefined;
  if (request.expected?.trim()) {
    try {
      expected = decodeExpected(request.expected, request.outputEncoding);
    } catch (error) {
      return failure(
        "INVALID_INPUT",
        error instanceof Error
          ? error.message
          : "The expected digest is invalid.",
        "expected",
      );
    }
  }

  try {
    let digestBytes: Uint8Array;
    if (request.mode === "hmac") {
      const subtle =
        dependencies.subtle === undefined
          ? globalThis.crypto?.subtle
          : dependencies.subtle;
      if (!subtle) {
        return failure(
          "INTERNAL_ERROR",
          "Browser Web Crypto is unavailable.",
          "crypto",
        );
      }
      const cryptoKey = await subtle.importKey(
        "raw",
        key!,
        { name: "HMAC", hash: request.algorithm },
        false,
        ["sign"],
      );
      digestBytes = new Uint8Array(await subtle.sign("HMAC", cryptoKey, input));
    } else if (isShaHashAlgorithm(request.algorithm)) {
      const subtle =
        dependencies.subtle === undefined
          ? globalThis.crypto?.subtle
          : dependencies.subtle;
      if (!subtle) {
        return failure(
          "INTERNAL_ERROR",
          "Browser Web Crypto is unavailable.",
          "crypto",
        );
      }
      digestBytes = new Uint8Array(
        await subtle.digest(request.algorithm, input),
      );
    } else {
      if (!dependencies.digest) {
        return failure(
          "INTERNAL_ERROR",
          "The local checksum engine is unavailable.",
          "crypto",
        );
      }
      digestBytes = await dependencies.digest(request.algorithm, input);
      if (
        digestBytes.byteLength !==
        hashAlgorithmCapabilities[request.algorithm].digestBytes
      ) {
        return failure(
          "INTERNAL_ERROR",
          "The local checksum engine returned an invalid digest.",
          "crypto",
        );
      }
    }
    const digest = encodeDigest(digestBytes, request.outputEncoding);
    return {
      ok: true,
      value: {
        mode: request.mode,
        algorithm: request.algorithm,
        outputEncoding: request.outputEncoding,
        digest,
        text: digest,
        byteLength: input.byteLength,
        fileName:
          request.input.kind === "file" ? request.input.fileName : undefined,
        downloadName: downloadName(request),
        match: expected ? equalBytes(digestBytes, expected) : null,
      },
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "The browser could not calculate the digest.",
      "crypto",
    );
  }
}
