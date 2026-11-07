import type { DatabaseDialect } from "@/lib/tools/database/types";

export type DdlDialect = DatabaseDialect;

export type DdlLogicalType =
  | "text"
  | "integer"
  | "decimal"
  | "boolean"
  | "date"
  | "time"
  | "timestamp"
  | "uuid"
  | "json"
  | "binary";

export interface DdlColumnDefinition {
  name: string;
  type: DdlLogicalType;
  nullable: boolean;
  primaryKey: boolean;
  precision?: number;
  scale?: number;
}

export interface GenerateDdlRequest {
  dialect: DdlDialect;
  tableName: string;
  columns: DdlColumnDefinition[];
}

export interface GeneratedDdl {
  schemaVersion: 1;
  dialect: DdlDialect;
  sql: string;
  columnCount: number;
  primaryKeyColumnCount: number;
}
