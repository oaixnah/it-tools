import type { ToolExecutionResult } from "@/lib/tools/types";

export type BarcodeErrorCode =
  | "EMPTY_INPUT"
  | "INVALID_INPUT"
  | "LIMIT_EXCEEDED"
  | "UNSUPPORTED_VALUE"
  | "INTERNAL_ERROR";

export function barcodeFailure<Output = never>(
  code: BarcodeErrorCode,
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

export function barcodeUtf8Bytes(value: string) {
  return new TextEncoder().encode(value).byteLength;
}
