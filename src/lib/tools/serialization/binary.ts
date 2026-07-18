import {
  maxSerializationInputBytes,
  maxSerializationOutputBytes,
  type BinaryTextEncoding,
} from "./types";
import { base64ToBytes, hexToBytes } from "../binary";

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
