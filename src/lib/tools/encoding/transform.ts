import { decodeHTMLStrict, encode, EncodingMode, EntityLevel } from "entities";

import type { ToolExecutionResult } from "../types";
import { inspectJose } from "./jose";
import { convertPunycode } from "./punycode";
import {
  maxBase58InputBytes,
  maxEncodingInputBytes,
  maxEncodingOutputBytes,
  type BaseCodec,
  type EncodingRequest,
  type EncodingResponse,
  type QueryEntry,
} from "./types";

const encoder = new TextEncoder();
const base64Alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const base58Alphabet =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message } };
}

function inputSize(text?: string, bytes?: Uint8Array) {
  return bytes?.byteLength ?? encoder.encode(text ?? "").byteLength;
}

function checkInput(text?: string, bytes?: Uint8Array) {
  const size = inputSize(text, bytes);
  if (size === 0) return failure("EMPTY_INPUT", "Input is required.");
  if (size > maxEncodingInputBytes) {
    return failure("LIMIT_EXCEEDED", "Input is limited to 5 MiB.");
  }
  return size;
}

function checkOutput(text: string, bytes?: Uint8Array) {
  const size = bytes?.byteLength ?? encoder.encode(text).byteLength;
  if (size > maxEncodingOutputBytes) {
    return failure("LIMIT_EXCEEDED", "Expanded output is limited to 50 MiB.");
  }
  return size;
}

function bytesToBase64(bytes: Uint8Array) {
  let output = "";
  for (let offset = 0; offset < bytes.length; offset += 3) {
    const first = bytes[offset] ?? 0;
    const second = bytes[offset + 1] ?? 0;
    const third = bytes[offset + 2] ?? 0;
    const value = (first << 16) | (second << 8) | third;
    output += base64Alphabet[(value >>> 18) & 63];
    output += base64Alphabet[(value >>> 12) & 63];
    output +=
      offset + 1 < bytes.length ? base64Alphabet[(value >>> 6) & 63] : "=";
    output += offset + 2 < bytes.length ? base64Alphabet[value & 63] : "=";
  }
  return output;
}

function base64ToBytes(value: string) {
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  const output = new Uint8Array((value.length / 4) * 3 - padding);
  let target = 0;
  for (let offset = 0; offset < value.length; offset += 4) {
    const chunk =
      (base64Alphabet.indexOf(value[offset]) << 18) |
      (base64Alphabet.indexOf(value[offset + 1]) << 12) |
      ((value[offset + 2] === "="
        ? 0
        : base64Alphabet.indexOf(value[offset + 2])) <<
        6) |
      (value[offset + 3] === "="
        ? 0
        : base64Alphabet.indexOf(value[offset + 3]));
    if (target < output.length) output[target++] = (chunk >>> 16) & 255;
    if (target < output.length) output[target++] = (chunk >>> 8) & 255;
    if (target < output.length) output[target++] = chunk & 255;
  }
  return output;
}

function normalizeBase64(
  source: string,
  codec: "base64" | "base64url",
  compatible: boolean,
) {
  let value = source;
  const warnings: string[] = [];
  if (compatible) {
    const compact = value.replace(/[\t\n\f\r ]+/g, "");
    if (compact !== value) warnings.push("ASCII whitespace was ignored.");
    value = compact;
  }
  const alphabet =
    codec === "base64" ? /^[A-Za-z0-9+/]*={0,2}$/ : /^[A-Za-z0-9_-]*={0,2}$/;
  if (!alphabet.test(value) || /=/.test(value.slice(0, -2))) {
    throw new Error(
      `Input is not valid ${codec === "base64" ? "Base64" : "Base64URL"}.`,
    );
  }
  const firstPadding = value.indexOf("=");
  const raw = firstPadding === -1 ? value : value.slice(0, firstPadding);
  const suppliedPadding = firstPadding === -1 ? 0 : value.length - firstPadding;
  if (raw.length % 4 === 1)
    throw new Error("Encoded length cannot represent complete bytes.");
  const requiredPadding = (4 - (raw.length % 4)) % 4;
  if (suppliedPadding > 0 && suppliedPadding !== requiredPadding) {
    throw new Error("Padding is not canonical for the encoded length.");
  }
  if (
    codec === "base64" &&
    suppliedPadding === 0 &&
    requiredPadding > 0 &&
    !compatible
  ) {
    throw new Error("Base64 padding is required in strict mode.");
  }
  if (suppliedPadding === 0 && requiredPadding > 0) {
    if (codec === "base64")
      warnings.push("Missing Base64 padding was restored.");
    value += "=".repeat(requiredPadding);
  }
  if (codec === "base64url")
    value = value.replaceAll("-", "+").replaceAll("_", "/");
  return { value, warnings };
}

function encodeBase(
  codec: BaseCodec,
  bytes: Uint8Array,
  includePadding?: boolean,
) {
  if (codec === "base64" || codec === "base64url") {
    let value = bytesToBase64(bytes);
    if (codec === "base64url") {
      value = value.replaceAll("+", "-").replaceAll("/", "_");
      if (!includePadding) value = value.replace(/=+$/, "");
    }
    return value;
  }
  if (codec === "base32") {
    let output = "";
    let accumulator = 0;
    let bits = 0;
    for (const byte of bytes) {
      accumulator = (accumulator << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        bits -= 5;
        output += base32Alphabet[(accumulator >>> bits) & 31];
      }
    }
    if (bits > 0) output += base32Alphabet[(accumulator << (5 - bits)) & 31];
    if (includePadding ?? true)
      output += "=".repeat((8 - (output.length % 8)) % 8);
    return output;
  }
  if (codec === "base58") {
    let leadingZeroes = 0;
    while (leadingZeroes < bytes.length && bytes[leadingZeroes] === 0)
      leadingZeroes++;
    if (leadingZeroes === bytes.length) return "1".repeat(leadingZeroes);

    const digits = [0];
    for (let index = leadingZeroes; index < bytes.length; index++) {
      let carry = bytes[index];
      for (let digit = 0; digit < digits.length; digit++) {
        carry += digits[digit] << 8;
        digits[digit] = carry % 58;
        carry = Math.floor(carry / 58);
      }
      while (carry > 0) {
        digits.push(carry % 58);
        carry = Math.floor(carry / 58);
      }
    }
    return (
      "1".repeat(leadingZeroes) +
      digits
        .reverse()
        .map((digit) => base58Alphabet[digit])
        .join("")
    );
  }
  if (codec === "hex") {
    return [...bytes]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }
  if (codec === "binary") {
    return [...bytes]
      .map((byte) => byte.toString(2).padStart(8, "0"))
      .join(" ");
  }
  if ([...bytes].some((byte) => byte > 127)) {
    throw new Error("ASCII supports byte values from 0 to 127 only.");
  }
  return [...bytes].join(" ");
}

function decodeBase(codec: BaseCodec, source: string, compatible: boolean) {
  if (codec === "base64" || codec === "base64url") {
    const normalized = normalizeBase64(source, codec, compatible);
    return {
      bytes: base64ToBytes(normalized.value),
      warnings: normalized.warnings,
    };
  }
  if (codec === "base32") {
    let value = source;
    const warnings: string[] = [];
    if (compatible) {
      const compact = value.replace(/[\t\n\f\r ]+/g, "");
      if (compact !== value) warnings.push("ASCII whitespace was ignored.");
      value = compact;
      const upper = value.toUpperCase();
      if (upper !== value) warnings.push("Lowercase Base32 was normalized.");
      value = upper;
    }
    if (!value) throw new Error("Base32 input is empty after normalization.");
    if (!/^[A-Z2-7]*={0,6}$/.test(value))
      throw new Error("Input is not valid RFC 4648 Base32.");
    const firstPadding = value.indexOf("=");
    const raw = firstPadding === -1 ? value : value.slice(0, firstPadding);
    const suppliedPadding =
      firstPadding === -1 ? 0 : value.length - firstPadding;
    const remainder = raw.length % 8;
    const expectedPadding = new Map([
      [0, 0],
      [2, 6],
      [4, 4],
      [5, 3],
      [7, 1],
    ]).get(remainder);
    if (expectedPadding === undefined)
      throw new Error("Encoded length cannot represent complete bytes.");
    if (suppliedPadding > 0 && suppliedPadding !== expectedPadding)
      throw new Error("Padding is not canonical for the encoded length.");
    if (suppliedPadding === 0 && expectedPadding > 0) {
      if (!compatible)
        throw new Error("Base32 padding is required in strict mode.");
      warnings.push("Missing Base32 padding was restored.");
    }

    const output: number[] = [];
    let accumulator = 0;
    let bits = 0;
    for (const character of raw) {
      accumulator = (accumulator << 5) | base32Alphabet.indexOf(character);
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        output.push((accumulator >>> bits) & 255);
      }
    }
    if (bits > 0 && (accumulator & ((1 << bits) - 1)) !== 0)
      throw new Error("Base32 contains non-zero padding bits.");
    return { bytes: Uint8Array.from(output), warnings };
  }
  if (codec === "base58") {
    let value = source;
    const warnings: string[] = [];
    if (compatible) {
      const compact = value.replace(/[\t\n\f\r ]+/g, "");
      if (compact !== value) warnings.push("ASCII whitespace was ignored.");
      value = compact;
    }
    if (!value) throw new Error("Base58 input is empty after normalization.");
    if (![...value].every((character) => base58Alphabet.includes(character)))
      throw new Error(
        "Input contains a character outside the Bitcoin Base58 alphabet.",
      );
    let leadingZeroes = 0;
    while (leadingZeroes < value.length && value[leadingZeroes] === "1")
      leadingZeroes++;
    if (leadingZeroes === value.length)
      return { bytes: new Uint8Array(leadingZeroes), warnings };

    const bytes = [0];
    for (let index = leadingZeroes; index < value.length; index++) {
      let carry = base58Alphabet.indexOf(value[index]);
      for (let byte = 0; byte < bytes.length; byte++) {
        carry += bytes[byte] * 58;
        bytes[byte] = carry & 255;
        carry >>= 8;
      }
      while (carry > 0) {
        bytes.push(carry & 255);
        carry >>= 8;
      }
    }
    return {
      bytes: Uint8Array.from([
        ...Array.from({ length: leadingZeroes }, () => 0),
        ...bytes.reverse(),
      ]),
      warnings,
    };
  }
  let value = source;
  const warnings: string[] = [];
  if (compatible) {
    const cleaned =
      codec === "hex"
        ? value.replace(/(?:0x)?([0-9a-fA-F]{2})[\s:_-]*/g, "$1")
        : value.replace(/[\s_:-]+/g, "");
    if (cleaned !== value) warnings.push("Common separators were ignored.");
    value = cleaned;
  }
  if (codec === "hex") {
    if (!/^[0-9a-fA-F]+$/.test(value) || value.length % 2 !== 0) {
      throw new Error(
        "Hex input must contain complete pairs of hexadecimal digits.",
      );
    }
    return {
      bytes: Uint8Array.from(
        value.match(/../g)!.map((pair) => Number.parseInt(pair, 16)),
      ),
      warnings,
    };
  }
  if (codec === "binary") {
    const compact = value.includes(" ") ? value.split(" ").join("") : value;
    if (
      !/^[01]+$/.test(compact) ||
      compact.length % 8 !== 0 ||
      (!compatible &&
        value.includes(" ") &&
        !/^[01]{8}( [01]{8})*$/.test(value))
    ) {
      throw new Error("Binary input must contain complete 8-bit groups.");
    }
    return {
      bytes: Uint8Array.from(
        compact.match(/.{8}/g)!.map((group) => Number.parseInt(group, 2)),
      ),
      warnings,
    };
  }
  if (!/^\d{1,3}( \d{1,3})*$/.test(value)) {
    throw new Error("ASCII input must be space-separated decimal values.");
  }
  const values = value.split(" ").map(Number);
  if (values.some((byte) => byte < 0 || byte > 127)) {
    throw new Error("ASCII supports values from 0 to 127 only.");
  }
  return { bytes: Uint8Array.from(values), warnings };
}

function strictUtf8(bytes: Uint8Array) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

function binaryPreview(bytes: Uint8Array) {
  const shown = bytes.slice(0, 256);
  const text = [...shown]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join(" ");
  return bytes.length > shown.length
    ? `${text}\n… (${bytes.length} bytes)`
    : text;
}

function executeBase(request: Extract<EncodingRequest, { kind: "base" }>) {
  const checked = checkInput(request.text, request.bytes);
  if (typeof checked !== "number") return checked;
  if (request.codec === "base58" && checked > maxBase58InputBytes)
    return failure("LIMIT_EXCEEDED", "Base58 input is limited to 8 KiB.");
  try {
    if (request.operation === "encode") {
      const bytes = request.bytes ?? encoder.encode(request.text!);
      const text = encodeBase(request.codec, bytes, request.includePadding);
      const outputSize = checkOutput(text);
      if (typeof outputSize !== "number") return outputSize;
      const suffix =
        request.codec === "binary" || request.codec === "ascii"
          ? `${request.codec}.txt`
          : request.codec;
      return {
        ok: true,
        value: {
          kind: "base",
          text,
          binary: false,
          fileName: `${request.sourceName ?? "encoded"}.${suffix}`,
          mimeType: "text/plain;charset=utf-8",
          warnings: [],
          stats: { inputBytes: checked, outputBytes: outputSize },
        },
      } satisfies ToolExecutionResult<EncodingResponse>;
    }
    const decoded = decodeBase(
      request.codec,
      request.text!,
      request.compatible ?? false,
    );
    const outputSize = checkOutput("", decoded.bytes);
    if (typeof outputSize !== "number") return outputSize;
    const text = strictUtf8(decoded.bytes);
    return {
      ok: true,
      value: {
        kind: "base",
        text: text ?? binaryPreview(decoded.bytes),
        bytes: decoded.bytes,
        binary: text === undefined,
        fileName: text === undefined ? "decoded.bin" : "decoded.txt",
        mimeType:
          text === undefined
            ? "application/octet-stream"
            : "text/plain;charset=utf-8",
        warnings: decoded.warnings,
        stats: { inputBytes: checked, outputBytes: outputSize },
      },
    } satisfies ToolExecutionResult<EncodingResponse>;
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "Invalid encoded input.",
    );
  }
}

function byteEscape(byte: number) {
  return `=${byte.toString(16).toUpperCase().padStart(2, "0")}`;
}

function quotedPrintableToken(byte: number, atLineEnd: boolean) {
  if ((byte === 9 || byte === 32) && !atLineEnd)
    return String.fromCharCode(byte);
  if ((byte >= 33 && byte <= 60) || (byte >= 62 && byte <= 126))
    return String.fromCharCode(byte);
  return byteEscape(byte);
}

function encodeQuotedPrintable(bytes: Uint8Array) {
  let output = "";
  let line = "";
  const pushToken = (token: string) => {
    if (line.length + token.length > 75) {
      output += `${line}=\r\n`;
      line = "";
    }
    line += token;
  };

  for (let index = 0; index < bytes.length; index++) {
    const byte = bytes[index];
    if (byte === 13 && bytes[index + 1] === 10) {
      output += `${line}\r\n`;
      line = "";
      index++;
      continue;
    }
    const nextIsLineEnd =
      index + 1 === bytes.length ||
      (bytes[index + 1] === 13 && bytes[index + 2] === 10);
    pushToken(quotedPrintableToken(byte, nextIsLineEnd));
  }
  return output + line;
}

function lineLengthWarnings(source: string, compatible: boolean) {
  const warnings: string[] = [];
  const lines = source.split(/\r\n|\n/);
  if (lines.some((line) => line.length > 76)) {
    if (!compatible)
      throw new Error(
        "Quoted-printable physical lines are limited to 76 characters.",
      );
    warnings.push(
      "A physical line exceeded the RFC 2045 limit of 76 characters.",
    );
  }
  return warnings;
}

function decodeQuotedPrintable(source: string, compatible: boolean) {
  const warnings = lineLengthWarnings(source, compatible);
  const bytes: number[] = [];
  const warn = (message: string) => {
    if (!warnings.includes(message)) warnings.push(message);
  };

  for (let index = 0; index < source.length;) {
    const code = source.charCodeAt(index);
    if (source[index] === "=") {
      if (source.slice(index + 1, index + 3) === "\r\n") {
        index += 3;
        continue;
      }
      if (source[index + 1] === "\n" && compatible) {
        warn("LF-only soft line breaks were accepted.");
        index += 2;
        continue;
      }
      const pair = source.slice(index + 1, index + 3);
      if (/^[0-9A-F]{2}$/.test(pair)) {
        bytes.push(Number.parseInt(pair, 16));
        index += 3;
        continue;
      }
      if (compatible && /^[0-9a-fA-F]{2}$/.test(pair)) {
        warn("Lowercase hexadecimal escapes were accepted.");
        bytes.push(Number.parseInt(pair, 16));
        index += 3;
        continue;
      }
      throw new Error(`Invalid quoted-printable escape at offset ${index}.`);
    }
    if (source[index] === "\r" && source[index + 1] === "\n") {
      bytes.push(13, 10);
      index += 2;
      continue;
    }
    if (source[index] === "\n") {
      if (!compatible)
        throw new Error(
          "Quoted-printable line breaks must use CRLF in strict mode.",
        );
      warn("LF-only hard line breaks were accepted.");
      bytes.push(10);
      index++;
      continue;
    }
    if (
      (code === 9 || code === 32) &&
      (index + 1 === source.length ||
        source.slice(index + 1, index + 3) === "\r\n" ||
        source[index + 1] === "\n")
    ) {
      if (!compatible)
        throw new Error(
          "Raw spaces and tabs are not allowed at the end of a line.",
        );
      warn("Raw trailing whitespace was accepted.");
    }
    if (code > 126 || (code < 32 && code !== 9) || source[index] === "\r")
      throw new Error(`Invalid quoted-printable character at offset ${index}.`);
    bytes.push(code);
    index++;
  }
  return { bytes: Uint8Array.from(bytes), warnings };
}

function mimeQEncode(bytes: Uint8Array) {
  return [...bytes]
    .map((byte) => {
      if (byte === 32) return "_";
      if (
        byte >= 33 &&
        byte <= 126 &&
        byte !== 61 &&
        byte !== 63 &&
        byte !== 95
      )
        return String.fromCharCode(byte);
      return byteEscape(byte);
    })
    .join("");
}

function mimeQDecode(value: string, compatible: boolean) {
  const bytes: number[] = [];
  const warnings: string[] = [];
  for (let index = 0; index < value.length;) {
    if (value[index] === "_") {
      bytes.push(32);
      index++;
      continue;
    }
    if (value[index] === "=") {
      const pair = value.slice(index + 1, index + 3);
      if (/^[0-9A-F]{2}$/.test(pair)) {
        bytes.push(Number.parseInt(pair, 16));
        index += 3;
        continue;
      }
      if (compatible && /^[0-9a-fA-F]{2}$/.test(pair)) {
        if (!warnings.includes("Lowercase MIME Q escapes were accepted."))
          warnings.push("Lowercase MIME Q escapes were accepted.");
        bytes.push(Number.parseInt(pair, 16));
        index += 3;
        continue;
      }
      throw new Error(
        "MIME Q encoding contains an invalid hexadecimal escape.",
      );
    }
    const code = value.charCodeAt(index);
    if (code < 33 || code > 126 || value[index] === "?")
      throw new Error("MIME Q encoding contains an invalid literal character.");
    bytes.push(code);
    index++;
  }
  return { bytes: Uint8Array.from(bytes), warnings };
}

function concatBytes(left: Uint8Array, right: Uint8Array) {
  const output = new Uint8Array(left.length + right.length);
  output.set(left);
  output.set(right, left.length);
  return output;
}

function encodeMimeHeader(source: string, encoding: "q" | "b") {
  assertValidUnicode(source);
  const prefix = `=?UTF-8?${encoding.toUpperCase()}?`;
  const maximumPayload = 75 - prefix.length - 2;
  const words: string[] = [];
  let chunk = new Uint8Array();

  const encodedPayload = (bytes: Uint8Array) =>
    encoding === "q" ? mimeQEncode(bytes) : bytesToBase64(bytes);
  for (const character of source) {
    const next = concatBytes(chunk, encoder.encode(character));
    if (chunk.length > 0 && encodedPayload(next).length > maximumPayload) {
      words.push(`${prefix}${encodedPayload(chunk)}?=`);
      chunk = encoder.encode(character);
    } else {
      chunk = next;
    }
  }
  if (chunk.length > 0) words.push(`${prefix}${encodedPayload(chunk)}?=`);
  return words.join("\r\n ");
}

function decodeMimeBytes(bytes: Uint8Array, charset: string) {
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset, { fatal: true });
  } catch {
    throw new Error(`Unsupported MIME charset: ${charset}.`);
  }
  try {
    return decoder.decode(bytes);
  } catch {
    throw new Error(`MIME payload is not valid ${charset} text.`);
  }
}

function decodeMimeHeader(source: string, compatible: boolean) {
  const pattern = /=\?([^?\s]+)\?([bBqQ])\?([^?]*)\?=/g;
  const matches = [...source.matchAll(pattern)];
  if (matches.length === 0 || matches.some((match) => match[0].length > 75))
    throw new Error("Input does not contain valid MIME encoded-words.");

  let output = "";
  let cursor = 0;
  let previousWasWord = false;
  const warnings: string[] = [];
  for (const match of matches) {
    const start = match.index;
    const between = source.slice(cursor, start);
    if (between.includes("=?"))
      throw new Error("Input contains a malformed MIME encoded-word.");
    if (!(previousWasWord && /^[\t\r\n ]*$/.test(between))) output += between;

    let decodedBytes: Uint8Array;
    if (match[2].toLowerCase() === "b") {
      const normalized = normalizeBase64(match[3], "base64", compatible);
      decodedBytes = base64ToBytes(normalized.value);
      for (const warning of normalized.warnings)
        if (!warnings.includes(warning)) warnings.push(warning);
    } else {
      const decoded = mimeQDecode(match[3], compatible);
      decodedBytes = decoded.bytes;
      for (const warning of decoded.warnings)
        if (!warnings.includes(warning)) warnings.push(warning);
    }
    output += decodeMimeBytes(decodedBytes, match[1]);
    cursor = start + match[0].length;
    previousWasWord = true;
  }
  const tail = source.slice(cursor);
  if (tail.includes("=?"))
    throw new Error("Input contains a malformed MIME encoded-word.");
  return { text: output + tail, warnings };
}

function mailResponse(
  format: "quoted-printable" | "mime-header",
  inputBytes: number,
  text: string,
  warnings: string[],
  fileName: string,
  bytes?: Uint8Array,
) {
  const outputSize = checkOutput(text, bytes);
  if (typeof outputSize !== "number") return outputSize;
  const decodedText = bytes ? strictUtf8(bytes) : text;
  return {
    ok: true,
    value: {
      kind: "mail",
      format,
      text: bytes ? (decodedText ?? binaryPreview(bytes)) : text,
      bytes,
      binary: Boolean(bytes && decodedText === undefined),
      fileName,
      mimeType:
        bytes && decodedText === undefined
          ? "application/octet-stream"
          : "text/plain;charset=utf-8",
      warnings,
      stats: { inputBytes, outputBytes: outputSize },
    },
  } satisfies ToolExecutionResult<EncodingResponse>;
}

function executeMail(request: Extract<EncodingRequest, { kind: "mail" }>) {
  const checked = checkInput(request.text, request.bytes);
  if (typeof checked !== "number") return checked;
  try {
    if (request.format === "quoted-printable") {
      if (request.operation === "encode") {
        const text = encodeQuotedPrintable(
          request.bytes ?? encoder.encode(request.text!),
        );
        return mailResponse(
          request.format,
          checked,
          text,
          [],
          `${request.sourceName ?? "encoded"}.quoted-printable.txt`,
        );
      }
      const decoded = decodeQuotedPrintable(
        request.text!,
        request.compatible ?? false,
      );
      return mailResponse(
        request.format,
        checked,
        "",
        decoded.warnings,
        strictUtf8(decoded.bytes) === undefined ? "decoded.bin" : "decoded.txt",
        decoded.bytes,
      );
    }
    if (request.bytes)
      throw new Error("MIME Header encoding accepts text input only.");
    const converted =
      request.operation === "encode"
        ? {
            text: encodeMimeHeader(request.text!, request.mimeEncoding ?? "q"),
            warnings: [] as string[],
          }
        : decodeMimeHeader(request.text!, request.compatible ?? false);
    return mailResponse(
      request.format,
      checked,
      converted.text,
      converted.warnings,
      "mime-header.txt",
    );
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "Mail encoding failed.",
    );
  }
}

function hasMalformedPercent(value: string) {
  return /%(?![0-9a-fA-F]{2})/.test(value);
}

function preparePercentInput(value: string, compatible: boolean) {
  if (!hasMalformedPercent(value)) return { value, warnings: [] as string[] };
  if (!compatible)
    throw new Error(
      "Percent escapes must contain exactly two hexadecimal digits.",
    );
  return {
    value: value.replace(/%(?![0-9a-fA-F]{2})/g, "%25"),
    warnings: ["Malformed percent signs were preserved as literal text."],
  };
}

function textResponse(
  input: string,
  text: string,
  warnings: string[],
  fileName: string,
) {
  const outputSize = checkOutput(text);
  if (typeof outputSize !== "number") return outputSize;
  return {
    ok: true,
    value: {
      kind: "text",
      text,
      fileName,
      mimeType: "text/plain;charset=utf-8",
      warnings,
      stats: { inputBytes: inputSize(input), outputBytes: outputSize },
    },
  } satisfies ToolExecutionResult<EncodingResponse>;
}

function executeUrl(request: Extract<EncodingRequest, { kind: "url" }>) {
  const checked = checkInput(request.text);
  if (typeof checked !== "number") return checked;
  try {
    const prepared =
      request.operation === "decode"
        ? preparePercentInput(request.text, request.compatible ?? false)
        : { value: request.text, warnings: [] };
    const text =
      request.operation === "encode"
        ? request.mode === "uri"
          ? encodeURI(request.text)
          : encodeURIComponent(request.text)
        : request.mode === "uri"
          ? decodeURI(prepared.value)
          : decodeURIComponent(prepared.value);
    return textResponse(
      request.text,
      text,
      prepared.warnings,
      "url-result.txt",
    );
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "URL conversion failed.",
    );
  }
}

function querySource(value: string) {
  const trimmed = value.trim();
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed))
    return new URL(trimmed).search.slice(1);
  const question = trimmed.indexOf("?");
  const source =
    question >= 0 ? trimmed.slice(question + 1) : trimmed.replace(/^\?/, "");
  return source.split("#", 1)[0];
}

function executeQueryParse(
  request: Extract<EncodingRequest, { kind: "query-parse" }>,
) {
  const checked = checkInput(request.text);
  if (typeof checked !== "number") return checked;
  try {
    const prepared = preparePercentInput(
      querySource(request.text),
      request.compatible ?? false,
    );
    const entries = [...new URLSearchParams(prepared.value)].map(
      ([key, value]) => ({ key, value }),
    );
    return {
      ok: true,
      value: {
        kind: "query",
        entries,
        warnings: prepared.warnings,
        stats: {
          inputBytes: checked,
          outputBytes: inputSize(JSON.stringify(entries)),
        },
      },
    } satisfies ToolExecutionResult<EncodingResponse>;
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "Query parsing failed.",
    );
  }
}

function executeQueryBuild(
  request: Extract<EncodingRequest, { kind: "query-build" }>,
) {
  const parameters = new URLSearchParams();
  for (const entry of request.entries)
    parameters.append(entry.key, entry.value);
  const encoded = parameters.toString();
  const text = encoded && request.includeQuestionMark ? `?${encoded}` : encoded;
  const source = JSON.stringify(request.entries);
  if (inputSize(source) > maxEncodingInputBytes)
    return failure("LIMIT_EXCEEDED", "Input is limited to 5 MiB.");
  return textResponse(source, text, [], "query-string.txt");
}

function assertValidUnicode(value: string) {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!Number.isInteger(next) || next < 0xdc00 || next > 0xdfff)
        throw new Error("Input contains an isolated high surrogate.");
      index++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      throw new Error("Input contains an isolated low surrogate.");
    }
  }
}

function unicodeEscape(value: string, all: boolean, surrogatePairs: boolean) {
  assertValidUnicode(value);
  let output = "";
  for (const character of value) {
    const point = character.codePointAt(0)!;
    if (character === "\\") output += "\\\\";
    else if (!all && point <= 0x7f) output += character;
    else if (point <= 0xffff)
      output += `\\u${point.toString(16).toUpperCase().padStart(4, "0")}`;
    else if (!surrogatePairs)
      output += `\\u{${point.toString(16).toUpperCase()}}`;
    else {
      const offset = point - 0x10000;
      const high = 0xd800 + (offset >> 10);
      const low = 0xdc00 + (offset & 0x3ff);
      output += `\\u${high.toString(16).toUpperCase()}\\u${low.toString(16).toUpperCase()}`;
    }
  }
  return output;
}

function unicodeUnescape(value: string) {
  let output = "";
  for (let index = 0; index < value.length;) {
    if (value[index] !== "\\") {
      output += value[index++];
      continue;
    }
    if (value[index + 1] === "\\") {
      output += "\\";
      index += 2;
      continue;
    }
    const brace = value.slice(index).match(/^\\u\{([0-9a-fA-F]{1,6})\}/);
    if (brace) {
      const point = Number.parseInt(brace[1], 16);
      if (point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff))
        throw new Error("Unicode escape is outside the scalar value range.");
      output += String.fromCodePoint(point);
      index += brace[0].length;
      continue;
    }
    const fixed = value.slice(index).match(/^\\u([0-9a-fA-F]{4})/);
    if (!fixed) throw new Error(`Invalid Unicode escape at offset ${index}.`);
    const first = Number.parseInt(fixed[1], 16);
    index += fixed[0].length;
    if (first >= 0xd800 && first <= 0xdbff) {
      const second = value.slice(index).match(/^\\u([0-9a-fA-F]{4})/);
      if (!second)
        throw new Error(
          "A high surrogate must be followed by a low surrogate escape.",
        );
      const low = Number.parseInt(second[1], 16);
      if (low < 0xdc00 || low > 0xdfff)
        throw new Error(
          "A high surrogate must be followed by a low surrogate escape.",
        );
      output += String.fromCharCode(first, low);
      index += second[0].length;
    } else if (first >= 0xdc00 && first <= 0xdfff)
      throw new Error("Isolated low surrogate escape is not valid Unicode.");
    else output += String.fromCharCode(first);
  }
  return output;
}

function quoteCharacter(quote: "single" | "double" | "backtick") {
  return quote === "single" ? "'" : quote === "double" ? '"' : "`";
}

function javascriptEscape(
  value: string,
  quote: "single" | "double" | "backtick",
  wrap: boolean,
  nonAscii: boolean,
) {
  assertValidUnicode(value);
  const selected = quoteCharacter(quote);
  let output = "";
  for (let index = 0; index < value.length; index++) {
    const character = value[index];
    const code = value.charCodeAt(index);
    const named: Record<string, string> = {
      "\b": "\\b",
      "\f": "\\f",
      "\n": "\\n",
      "\r": "\\r",
      "\t": "\\t",
      "\v": "\\v",
    };
    if (named[character]) output += named[character];
    else if (character === "\\") output += "\\\\";
    else if (character === selected) output += `\\${character}`;
    else if (
      quote === "backtick" &&
      character === "$" &&
      value[index + 1] === "{"
    )
      output += "\\$";
    else if (code < 0x20 || code === 0x7f)
      output += `\\x${code.toString(16).toUpperCase().padStart(2, "0")}`;
    else if (nonAscii && code > 0x7f) {
      const point = value.codePointAt(index)!;
      output +=
        point > 0xffff
          ? `\\u{${point.toString(16).toUpperCase()}}`
          : `\\u${code.toString(16).toUpperCase().padStart(4, "0")}`;
      if (point > 0xffff) index++;
    } else output += character;
  }
  return wrap ? `${selected}${output}${selected}` : output;
}

function javascriptUnescape(
  value: string,
  configuredQuote: "single" | "double" | "backtick",
  wrapped: boolean,
) {
  let source = value;
  let quote = quoteCharacter(configuredQuote);
  if (wrapped) {
    if (
      source.length < 2 ||
      !["'", '"', "`"].includes(source[0]) ||
      source.at(-1) !== source[0]
    )
      throw new Error("Wrapped JavaScript input must use matching quotes.");
    quote = source[0];
    source = source.slice(1, -1);
  }
  let output = "";
  for (let index = 0; index < source.length;) {
    if (source[index] !== "\\") {
      if (source[index] === quote)
        throw new Error("The selected quote must be escaped.");
      output += source[index++];
      continue;
    }
    const next = source[index + 1];
    if (!next) throw new Error("Trailing backslash is not a complete escape.");
    const named: Record<string, string> = {
      b: "\b",
      f: "\f",
      n: "\n",
      r: "\r",
      t: "\t",
      v: "\v",
      "\\": "\\",
      "'": "'",
      '"': '"',
      "`": "`",
      $: "$",
    };
    if (named[next] !== undefined) {
      output += named[next];
      index += 2;
      continue;
    }
    if (next === "0") {
      if (/\d/.test(source[index + 2] ?? ""))
        throw new Error("Legacy octal escapes are not supported.");
      output += "\0";
      index += 2;
      continue;
    }
    const hex = source.slice(index).match(/^\\x([0-9a-fA-F]{2})/);
    if (hex) {
      output += String.fromCharCode(Number.parseInt(hex[1], 16));
      index += hex[0].length;
      continue;
    }
    if (next === "u") {
      const rest = unicodeUnescape(
        source
          .slice(index)
          .match(
            /^\\u(?:\{[0-9a-fA-F]{1,6}\}|[0-9a-fA-F]{4}(?:\\u[0-9a-fA-F]{4})?)/,
          )?.[0] ?? "",
      );
      if (!rest)
        throw new Error(
          `Invalid JavaScript Unicode escape at offset ${index}.`,
        );
      const matched = source
        .slice(index)
        .match(
          /^\\u(?:\{[0-9a-fA-F]{1,6}\}|[0-9a-fA-F]{4}(?:\\u[0-9a-fA-F]{4})?)/,
        )![0];
      output += rest;
      index += matched.length;
      continue;
    }
    if (/[1-9]/.test(next))
      throw new Error("Legacy octal escapes are not supported.");
    throw new Error(`Unsupported JavaScript escape \\${next}.`);
  }
  assertValidUnicode(output);
  return output;
}

function executeEscape(request: Extract<EncodingRequest, { kind: "escape" }>) {
  const checked = checkInput(request.text);
  if (typeof checked !== "number") return checked;
  try {
    let text: string;
    if (request.format === "html") {
      text =
        request.operation === "escape"
          ? request.htmlAllNonAscii
            ? encode(request.text, {
                level: EntityLevel.HTML,
                mode: EncodingMode.ASCII,
              })
            : request.text.replace(
                /[&<>"']/g,
                (character) =>
                  ({
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;",
                  })[character]!,
              )
          : decodeHTMLStrict(request.text);
    } else if (request.format === "unicode") {
      text =
        request.operation === "escape"
          ? unicodeEscape(
              request.text,
              request.unicodeAll ?? false,
              request.unicodeSurrogatePairs ?? false,
            )
          : unicodeUnescape(request.text);
    } else {
      const quote = request.quote ?? "double";
      text =
        request.operation === "escape"
          ? javascriptEscape(
              request.text,
              quote,
              request.wrap ?? true,
              request.javascriptEscapeNonAscii ?? false,
            )
          : javascriptUnescape(request.text, quote, request.wrap ?? true);
    }
    return textResponse(request.text, text, [], "escaped-text.txt");
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "Escape conversion failed.",
    );
  }
}

function executePunycode(
  request: Extract<EncodingRequest, { kind: "punycode" }>,
) {
  const checked = checkInput(request.text);
  if (typeof checked !== "number") return checked;
  try {
    const converted = convertPunycode(request.text, request.operation);
    const outputSize = checkOutput(converted.text);
    if (typeof outputSize !== "number") return outputSize;
    return {
      ok: true,
      value: {
        kind: "punycode",
        operation: request.operation,
        ...converted,
        stats: { inputBytes: checked, outputBytes: outputSize },
      },
    } satisfies ToolExecutionResult<EncodingResponse>;
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "Punycode conversion failed.",
    );
  }
}

function executeJose(
  request: Extract<EncodingRequest, { kind: "jose-inspect" }>,
) {
  const checked = checkInput(request.text);
  if (typeof checked !== "number") return checked;
  try {
    const report = inspectJose(request.text, request.referenceTimeSeconds);
    const outputSize = checkOutput(JSON.stringify(report));
    if (typeof outputSize !== "number") return outputSize;
    return {
      ok: true,
      value: {
        ...report,
        stats: { inputBytes: checked, outputBytes: outputSize },
      },
    } satisfies ToolExecutionResult<EncodingResponse>;
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "JOSE inspection failed.",
    );
  }
}

export function executeEncoding(
  request: EncodingRequest,
): ToolExecutionResult<EncodingResponse> {
  if (request.kind === "base") return executeBase(request);
  if (request.kind === "url") return executeUrl(request);
  if (request.kind === "query-parse") return executeQueryParse(request);
  if (request.kind === "query-build") return executeQueryBuild(request);
  if (request.kind === "mail") return executeMail(request);
  if (request.kind === "punycode") return executePunycode(request);
  if (request.kind === "jose-inspect") return executeJose(request);
  return executeEscape(request);
}

export function bytesToSnapshot(bytes: Uint8Array) {
  return bytesToBase64(bytes);
}

export function bytesFromSnapshot(value: string) {
  const normalized = normalizeBase64(value, "base64", false);
  return base64ToBytes(normalized.value);
}

export function buildQuery(entries: QueryEntry[], includeQuestionMark = true) {
  return executeEncoding({ kind: "query-build", entries, includeQuestionMark });
}
