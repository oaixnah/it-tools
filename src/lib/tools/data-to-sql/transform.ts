import {
  quoteDatabaseIdentifier,
  validateDatabaseIdentifier,
} from "@/lib/tools/database/identifiers";
import { databaseDialects } from "@/lib/tools/database/types";
import type { TabularCell, TabularDataset } from "@/lib/tools/tabular/types";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type { DataToSqlRequest, GeneratedDataSql } from "./types";

export const maximumDataToSqlInputBytes = 1024 * 1024;
export const maximumDataToSqlOutputBytes = 8 * 1024 * 1024;
export const maximumDataToSqlColumns = 256;
export const maximumDataToSqlRows = 10_000;
export const maximumDataToSqlCells = 1_000_000;
export const maximumRowsPerStatement = 1_000;
export const defaultRowsPerStatement = 100;

const jsonNumber = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

function failure(
  code: ToolError["code"],
  message: string,
  path?: string,
): ToolExecutionResult<GeneratedDataSql> {
  return { ok: false, error: { code, message, path } };
}

function inferDelimitedCell(value: TabularCell): TabularCell {
  if (typeof value !== "string") return value;
  if (value === "null") return null;
  if (value === "true") return true;
  if (value === "false") return false;
  if (!jsonNumber.test(value)) return value;
  const number = Number(value);
  return Number.isFinite(number) ? number : value;
}

function sqlLiteral(
  value: TabularCell,
  dialect: DataToSqlRequest["dialect"],
  path: string,
): ToolExecutionResult<string> {
  if (value === null) return { ok: true, value: "NULL" };
  if (typeof value === "boolean")
    return {
      ok: true,
      value:
        dialect === "sqlite" || dialect === "sqlserver"
          ? value
            ? "1"
            : "0"
          : value
            ? "TRUE"
            : "FALSE",
    };
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Numbers must be finite.",
          path,
        },
      };
    if (Number.isInteger(value) && !Number.isSafeInteger(value))
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Integer values must be within the JavaScript safe range.",
          path,
        },
      };
    return { ok: true, value: String(value) };
  }
  if (value.includes("\0"))
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Text values cannot contain NUL characters.",
        path,
      },
    };
  const escaped =
    dialect === "mysql" || dialect === "mariadb"
      ? value.replaceAll("\\", "\\\\").replaceAll("'", "''")
      : value.replaceAll("'", "''");
  const literal = `'${escaped}'`;
  return {
    ok: true,
    value: dialect === "sqlserver" ? `N${literal}` : literal,
  };
}

export function generateDataSqlFromDataset(
  request: DataToSqlRequest,
  dataset: TabularDataset,
): ToolExecutionResult<GeneratedDataSql> {
  if (!request || typeof request !== "object")
    return failure("INVALID_INPUT", "A Data to SQL request is required.");
  if (!databaseDialects.includes(request.dialect))
    return failure(
      "UNSUPPORTED_VALUE",
      "Select a supported SQL dialect.",
      "dialect",
    );
  if (!["csv", "tsv", "json"].includes(request.inputFormat))
    return failure(
      "UNSUPPORTED_VALUE",
      "Select CSV, TSV, or JSON input.",
      "inputFormat",
    );
  if (!["preserve", "strict"].includes(request.textMode))
    return failure(
      "UNSUPPORTED_VALUE",
      "Select a supported text value mode.",
      "textMode",
    );
  if (
    !Number.isInteger(request.rowsPerStatement) ||
    request.rowsPerStatement < 1 ||
    request.rowsPerStatement > maximumRowsPerStatement
  )
    return failure(
      "INVALID_INPUT",
      `Rows per statement must be an integer from 1 to ${maximumRowsPerStatement}.`,
      "rowsPerStatement",
    );
  const tableName = validateDatabaseIdentifier(
    request.tableName,
    request.dialect,
    "tableName",
  );
  if (!tableName.ok) return tableName;
  if (!dataset.columns.length)
    return failure(
      "EMPTY_INPUT",
      "Input must contain at least one column.",
      "source",
    );
  if (!dataset.rows.length)
    return failure(
      "EMPTY_INPUT",
      "Input must contain at least one data row.",
      "source",
    );
  if (dataset.columns.length > maximumDataToSqlColumns)
    return failure(
      "LIMIT_EXCEEDED",
      `Input cannot contain more than ${maximumDataToSqlColumns} columns.`,
      "source",
    );
  if (dataset.rows.length > maximumDataToSqlRows)
    return failure(
      "LIMIT_EXCEEDED",
      `Input cannot contain more than ${maximumDataToSqlRows} rows.`,
      "source",
    );
  if (dataset.columns.length * dataset.rows.length > maximumDataToSqlCells)
    return failure(
      "LIMIT_EXCEEDED",
      `Input cannot contain more than ${maximumDataToSqlCells} cells.`,
      "source",
    );

  const names = new Set<string>();
  const columns: string[] = [];
  for (const [index, column] of dataset.columns.entries()) {
    const name = validateDatabaseIdentifier(
      column.name,
      request.dialect,
      `columns.${index}.name`,
    );
    if (!name.ok) return name;
    const comparable = name.value.toLocaleLowerCase("en-US");
    if (names.has(comparable))
      return failure(
        "INVALID_INPUT",
        "Column names must be unique ignoring case.",
        `columns.${index}.name`,
      );
    names.add(comparable);
    columns.push(name.value);
  }

  const quotedTable = quoteDatabaseIdentifier(tableName.value, request.dialect);
  const quotedColumns = columns
    .map((column) => quoteDatabaseIdentifier(column, request.dialect))
    .join(", ");
  const rowSql: string[] = [];
  for (const [rowIndex, row] of dataset.rows.entries()) {
    if (row.length !== columns.length)
      return failure(
        "INVALID_INPUT",
        `Row ${rowIndex + 1} has ${row.length} cells; expected ${columns.length}.`,
        `rows.${rowIndex}`,
      );
    const literals: string[] = [];
    for (const [columnIndex, raw] of row.entries()) {
      const value =
        request.inputFormat !== "json" && request.textMode === "strict"
          ? inferDelimitedCell(raw)
          : raw;
      const literal = sqlLiteral(
        value,
        request.dialect,
        `rows.${rowIndex}.${columnIndex}`,
      );
      if (!literal.ok) return literal;
      literals.push(literal.value);
    }
    rowSql.push(`  (${literals.join(", ")})`);
  }

  const statements: string[] = [];
  for (
    let start = 0;
    start < rowSql.length;
    start += request.rowsPerStatement
  ) {
    statements.push(
      `INSERT INTO ${quotedTable} (${quotedColumns}) VALUES\n${rowSql
        .slice(start, start + request.rowsPerStatement)
        .join(",\n")};`,
    );
  }
  const sql = `${statements.join("\n\n")}\n`;
  if (new TextEncoder().encode(sql).byteLength > maximumDataToSqlOutputBytes)
    return failure(
      "LIMIT_EXCEEDED",
      "Generated SQL exceeds the 8 MiB output limit.",
      "source",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      dialect: request.dialect,
      inputFormat: request.inputFormat,
      sql,
      rowCount: dataset.rows.length,
      columnCount: columns.length,
      statementCount: statements.length,
    },
  };
}
