export type CodeFormatLanguage =
  "html" | "css" | "javascript" | "sql" | "markdown";

export type CodeIndent = "2" | "4" | "tab";
export type SqlDialect =
  | "sql"
  | "mysql"
  | "postgresql"
  | "sqlite"
  | "transactsql"
  | "plsql"
  | "bigquery";
export type SqlKeywordCase = "preserve" | "upper" | "lower";

export interface CodeFormatOptions {
  indent: CodeIndent;
  printWidth: 80 | 100 | 120;
  singleQuote: boolean;
  semi: boolean;
  sqlDialect: SqlDialect;
  sqlKeywordCase: SqlKeywordCase;
}

export interface CodeFormatRequest {
  language: CodeFormatLanguage;
  source: string;
  options: CodeFormatOptions;
}

export interface CodeFormatResponse {
  language: CodeFormatLanguage;
  formatted: string;
}
