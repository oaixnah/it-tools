import type {
  ConfigDiagnostic,
  ConfigDiagnosticSummary,
} from "@/lib/tools/config-diagnostics/types";

export type DotenvQuoteStyle = "none" | "single" | "double";

export interface DotenvEntry {
  key: string;
  value: string;
  line: number;
  column: number;
  exported: boolean;
  quote: DotenvQuoteStyle;
  sensitive: boolean;
}

export interface RedactedDotenvEntry extends Omit<DotenvEntry, "value"> {
  value?: never;
}

export interface DotenvInspection {
  entries: DotenvEntry[];
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}

export interface RedactedDotenvInspection {
  entries: RedactedDotenvEntry[];
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}
