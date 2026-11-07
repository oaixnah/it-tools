import type {
  ConfigDiagnostic,
  ConfigDiagnosticSummary,
} from "@/lib/tools/config-diagnostics/types";
import type { DatabaseDialect } from "@/lib/tools/database/types";

export type { DatabaseDialect } from "@/lib/tools/database/types";

export type ConnectionStringStyle =
  "uri" | "postgres-keyword" | "sqlite-path" | "ado-net";

export type ConnectionComponentCategory =
  "endpoint" | "database" | "authentication" | "option" | "file";

export interface ConnectionStringInspectionRequest {
  dialect: DatabaseDialect;
  source: string;
}

export interface ConnectionStringComponent {
  key: string;
  normalizedKey: string;
  value: string;
  category: ConnectionComponentCategory;
  sensitive: boolean;
  sourceOrder: number;
}

export interface RedactedConnectionStringComponent extends Omit<
  ConnectionStringComponent,
  "value"
> {
  value?: never;
}

export interface ConnectionStringInspection {
  schemaVersion: 1;
  dialect: DatabaseDialect;
  style: ConnectionStringStyle;
  components: ConnectionStringComponent[];
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}

export interface RedactedConnectionStringInspection extends Omit<
  ConnectionStringInspection,
  "components"
> {
  components: RedactedConnectionStringComponent[];
}
