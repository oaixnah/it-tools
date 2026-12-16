export type SharedErrorCode =
  | "EMPTY_INPUT"
  | "INVALID_INPUT"
  | "INVALID_EXPRESSION"
  | "INVALID_PATCH"
  | "LIMIT_EXCEEDED"
  | "UNSUPPORTED_VALUE"
  | "CANCELLED"
  | "INTERNAL_ERROR";

export interface SharedError {
  code: SharedErrorCode;
  message: string;
  location?: { line: number; column: number };
  path?: string;
}

export type SharedResult<Output> =
  { ok: true; value: Output } | { ok: false; error: SharedError };
