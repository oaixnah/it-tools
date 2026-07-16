import { decodeHTMLStrict, encode, EncodingMode, EntityLevel } from "entities";

import type { ToolExecutionResult } from "../types";
import {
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
  includePadding: boolean,
) {
  if (codec === "base64" || codec === "base64url") {
    let value = bytesToBase64(bytes);
    if (codec === "base64url") {
      value = value.replaceAll("+", "-").replaceAll("/", "_");
      if (!includePadding) value = value.replace(/=+$/, "");
    }
    return value;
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
  try {
    if (request.operation === "encode") {
      const bytes = request.bytes ?? encoder.encode(request.text!);
      const text = encodeBase(
        request.codec,
        bytes,
        request.includePadding ?? false,
      );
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
      if (next < 0xdc00 || next > 0xdfff)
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

export function executeEncoding(
  request: EncodingRequest,
): ToolExecutionResult<EncodingResponse> {
  if (request.kind === "base") return executeBase(request);
  if (request.kind === "url") return executeUrl(request);
  if (request.kind === "query-parse") return executeQueryParse(request);
  if (request.kind === "query-build") return executeQueryBuild(request);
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
