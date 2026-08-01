import type { Locale } from "@/lib/i18n/config";

export type ExecutionMode = "local" | "server" | "hybrid";
export type ToolCategory =
  | "data-conversion"
  | "text-code"
  | "encoding-decoding"
  | "generators-cryptography"
  | "date-number-calculation"
  | "web-api"
  | "network-security"
  | "database-devops"
  | "webmaster-seo"
  | "qr-barcode"
  | "image-design"
  | "pdf-documents-files"
  | "ai-development";
export type ToolSensitivity = "normal" | "personal" | "secret";
export type ToolDataType = "text" | "file";
export type ToolPlan = "free" | "pro" | "team";
export type ToolRetention = "none" | "session" | "account";
export type ToolWorkspaceDataKind = "text" | "file";
export type ToolWorkspacePortDirection = "input" | "output";

export interface ToolWorkspacePort {
  id: string;
  direction: ToolWorkspacePortDirection;
  kind: ToolWorkspaceDataKind;
  format?: string;
  mediaTypes?: readonly string[];
  maxBytes?: number;
  label: LocalizedText;
  primary?: boolean;
}

export interface ToolWorkspaceDefinition {
  ports: readonly ToolWorkspacePort[];
  persistence?: "enabled" | "disabled";
}
export type ToolCapability =
  "offline" | "file-input" | "file-output" | "progress" | "cancel" | "history";
export type ToolIconName =
  | "braces"
  | "git-compare-arrows"
  | "file-code"
  | "code-xml"
  | "file-cog"
  | "settings"
  | "file-key"
  | "file-lock"
  | "table"
  | "columns"
  | "file-json"
  | "flask"
  | "code"
  | "case-sensitive"
  | "list-filter"
  | "chart-column"
  | "regex"
  | "file-diff"
  | "git-merge"
  | "wand-sparkles"
  | "notebook-pen"
  | "text-cursor-input"
  | "scan-text"
  | "binary"
  | "mail"
  | "link"
  | "text-quote"
  | "globe-2"
  | "scan-search"
  | "package-search"
  | "archive-restore"
  | "dice-5"
  | "fingerprint"
  | "lock-keyhole"
  | "key-round"
  | "shield-check"
  | "key-square"
  | "badge-check"
  | "file-signature"
  | "signature"
  | "file-plus-2"
  | "shield-plus"
  | "shield-ellipsis"
  | "clock-3"
  | "timer-reset"
  | "calendar-range"
  | "calendar-check-2"
  | "calendar-clock"
  | "ruler"
  | "calculator"
  | "network"
  | "tags"
  | "qr-code"
  | "image"
  | "palette";

export type LocalizedText = Record<Locale, string>;

export interface ToolSeo {
  title: LocalizedText;
  description: LocalizedText;
}

export interface ToolPrivacyPolicy {
  retention: ToolRetention;
}

export interface ToolDefinition {
  slug: string;
  icon: ToolIconName;
  category: ToolCategory;
  name: LocalizedText;
  description: LocalizedText;
  formatLabel: LocalizedText;
  keywords: Record<Locale, string[]>;
  seo: ToolSeo;
  executionMode: ExecutionMode;
  sensitivity: ToolSensitivity;
  privacy: ToolPrivacyPolicy;
  inputTypes: readonly ToolDataType[];
  outputTypes: readonly ToolDataType[];
  capabilities: readonly ToolCapability[];
  requiredPlan: ToolPlan;
  relatedTools: readonly string[];
  workspace: ToolWorkspaceDefinition;
}

export interface ToolError {
  code:
    | "EMPTY_INPUT"
    | "INVALID_INPUT"
    | "INVALID_EXPRESSION"
    | "INVALID_PATCH"
    | "LIMIT_EXCEEDED"
    | "UNSUPPORTED_VALUE"
    | "CANCELLED"
    | "INTERNAL_ERROR";
  message: string;
  location?: { line: number; column: number };
  field?: "left" | "right" | "base" | "patch";
  path?: string;
}

export interface ToolWarning {
  code: string;
  message: string;
  path?: string;
}

export interface ToolProgress {
  phase: string;
  completed: number;
  total?: number;
}

export type ToolExecutionResult<Output> =
  { ok: true; value: Output } | { ok: false; error: ToolError };

export interface ToolExecutionOptions {
  signal?: AbortSignal;
  onProgress?: (progress: ToolProgress) => void;
}

export interface ToolExecutor<Input, Output> {
  execute(
    input: Input,
    options?: ToolExecutionOptions,
  ): Promise<ToolExecutionResult<Output>>;
}

export type ToolExecutionStatus = "succeeded" | "failed" | "cancelled";

export interface ToolExecutionEvent<Input = unknown, Output = unknown> {
  id: string;
  toolSlug: string;
  action: string;
  status: ToolExecutionStatus;
  startedAt: number;
  completedAt: number;
  input: Input;
  output?: Output;
  error?: ToolError;
}
