import type { DatabaseDialect } from "@/lib/tools/database/types";

export type DataToSqlInputFormat = "csv" | "tsv" | "json";
export type DataToSqlTextMode = "preserve" | "strict";

export interface DataToSqlRequest {
  dialect: DatabaseDialect;
  inputFormat: DataToSqlInputFormat;
  source: string;
  tableName: string;
  hasHeader: boolean;
  textMode: DataToSqlTextMode;
  rowsPerStatement: number;
}

export interface GeneratedDataSql {
  schemaVersion: 1;
  dialect: DatabaseDialect;
  inputFormat: DataToSqlInputFormat;
  sql: string;
  rowCount: number;
  columnCount: number;
  statementCount: number;
}
