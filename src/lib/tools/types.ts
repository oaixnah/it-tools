import type { Locale } from "@/lib/i18n/config";

export type ExecutionMode = "local" | "server" | "hybrid";
export type ToolCategory = "data-conversion";
export type ToolSensitivity = "standard" | "sensitive";
export type ToolDataType = "text" | "file";
export type ToolPlan = "free" | "pro" | "team";

export type LocalizedText = Record<Locale, string>;

export interface ToolDefinition {
  slug: string;
  category: ToolCategory;
  name: LocalizedText;
  description: LocalizedText;
  keywords: Record<Locale, string[]>;
  executionMode: ExecutionMode;
  sensitivity: ToolSensitivity;
  inputType: ToolDataType;
  outputType: ToolDataType;
  requiredPlan: ToolPlan;
  relatedTools: readonly string[];
}

export interface ToolError {
  code:
    | "EMPTY_INPUT"
    | "INVALID_INPUT"
    | "INVALID_EXPRESSION"
    | "INVALID_PATCH"
    | "UNSUPPORTED_VALUE"
    | "CANCELLED"
    | "INTERNAL_ERROR";
  message: string;
  location?: { line: number; column: number };
  field?: "left" | "right" | "base" | "patch";
}

export type ToolExecutionResult<Output> =
  { ok: true; value: Output } | { ok: false; error: ToolError };

export interface ToolExecutionOptions {
  signal?: AbortSignal;
}

export interface ToolExecutor<Input, Output> {
  execute(
    input: Input,
    options?: ToolExecutionOptions,
  ): Promise<ToolExecutionResult<Output>>;
}
