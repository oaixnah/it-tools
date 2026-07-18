import {
  maxSerializationInputBytes,
  maxSerializationOutputBytes,
  type BinaryTextEncoding,
} from "./types";

const base64Alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function bytesToHex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(source: string) {
  const value = source.replace(/[\s:_-]+/g, "");
  if (!value || !/^[0-9a-fA-F]+$/.test(value) || value.length % 2 !== 0) {
    throw new Error("Hex input must contain complete byte pairs.");
  }
  return Uint8Array.from(
    value.match(/../g)!.map((pair) => Number.parseInt(pair, 16)),
  );
}

export function bytesToBase64(bytes: Uint8Array) {
  let output = "";
  for (let offset = 0; offset < bytes.length; offset += 3) {
    const a = bytes[offset] ?? 0;
    const b = bytes[offset + 1] ?? 0;
    const c = bytes[offset + 2] ?? 0;
    const value = (a << 16) | (b << 8) | c;
    output += base64Alphabet[(value >>> 18) & 63];
    output += base64Alphabet[(value >>> 12) & 63];
    output +=
      offset + 1 < bytes.length ? base64Alphabet[(value >>> 6) & 63] : "=";
    output += offset + 2 < bytes.length ? base64Alphabet[value & 63] : "=";
  }
  return output;
}

export function base64ToBytes(source: string) {
  const value = source.replace(/[\t\n\f\r ]+/g, "");
  if (!value || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    throw new Error("Input is not valid Base64.");
  }
  const firstPadding = value.indexOf("=");
  const raw = firstPadding < 0 ? value : value.slice(0, firstPadding);
  if (raw.length % 4 === 1) throw new Error("Base64 length is invalid.");
  const padded = raw + "=".repeat((4 - (raw.length % 4)) % 4);
  const padding = padded.endsWith("==") ? 2 : padded.endsWith("=") ? 1 : 0;
  const output = new Uint8Array((padded.length / 4) * 3 - padding);
  let target = 0;
  for (let offset = 0; offset < padded.length; offset += 4) {
    const chunk =
      (base64Alphabet.indexOf(padded[offset]) << 18) |
      (base64Alphabet.indexOf(padded[offset + 1]) << 12) |
      ((padded[offset + 2] === "="
        ? 0
        : base64Alphabet.indexOf(padded[offset + 2])) <<
        6) |
      (padded[offset + 3] === "="
        ? 0
        : base64Alphabet.indexOf(padded[offset + 3]));
    if (target < output.length) output[target++] = (chunk >>> 16) & 255;
    if (target < output.length) output[target++] = (chunk >>> 8) & 255;
    if (target < output.length) output[target++] = chunk & 255;
  }
  return output;
}

export function parseBinaryInput(
  encoding: BinaryTextEncoding,
  binaryText?: string,
  bytes?: Uint8Array,
) {
  const value =
    encoding === "file"
      ? bytes
      : encoding === "hex"
        ? hexToBytes(binaryText ?? "")
        : base64ToBytes(binaryText ?? "");
  if (!value?.byteLength) throw new Error("Binary input is required.");
  if (value.byteLength > maxSerializationInputBytes) {
    throw new Error("Binary input is limited to 5 MiB.");
  }
  return new Uint8Array(value);
}

export function ensureOutputLimit(bytes: Uint8Array | string) {
  const size =
    typeof bytes === "string"
      ? new TextEncoder().encode(bytes).byteLength
      : bytes.byteLength;
  if (size > maxSerializationOutputBytes) {
    throw new Error("Expanded output is limited to 50 MiB.");
  }
  return size;
}
