export type ConfigDiagnosticSeverity = "error" | "warning" | "info";

export interface ConfigSourceLocation {
  line: number;
  column: number;
  endColumn?: number;
}

export interface ConfigDiagnostic {
  code: string;
  severity: ConfigDiagnosticSeverity;
  message: string;
  location?: ConfigSourceLocation;
  path?: string;
}

export interface ConfigDiagnosticSummary {
  total: number;
  errors: number;
  warnings: number;
  info: number;
}

export interface RedactedConfigItem {
  label: string;
  line: number;
  annotations?: readonly string[];
}

export interface RedactedConfigReportInput {
  title: string;
  itemLabel: string;
  items: readonly RedactedConfigItem[];
  diagnostics: readonly ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
}
