import {
  quoteDatabaseIdentifier,
  validateDatabaseIdentifier,
} from "@/lib/tools/database/identifiers";
import { databaseDialects } from "@/lib/tools/database/types";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  DdlColumnDefinition,
  DdlDialect,
  DdlLogicalType,
  GenerateDdlRequest,
  GeneratedDdl,
} from "./types";

export const maximumDdlColumns = 256;
export const defaultDecimalPrecision = 18;
export const defaultDecimalScale = 2;

const logicalTypes = new Set<DdlLogicalType>([
  "text",
  "integer",
  "decimal",
  "boolean",
  "date",
  "time",
  "timestamp",
  "uuid",
  "json",
  "binary",
]);

const typeMappings: Record<
  Exclude<DdlLogicalType, "decimal">,
  Record<DdlDialect, string>
> = {
  text: {
    postgresql: "TEXT",
    mysql: "TEXT",
    mariadb: "TEXT",
    sqlite: "TEXT",
    sqlserver: "NVARCHAR(MAX)",
  },
  integer: {
    postgresql: "INTEGER",
    mysql: "INT",
    mariadb: "INT",
    sqlite: "INTEGER",
    sqlserver: "INT",
  },
  boolean: {
    postgresql: "BOOLEAN",
    mysql: "BOOLEAN",
    mariadb: "BOOLEAN",
    sqlite: "INTEGER",
    sqlserver: "BIT",
  },
  date: {
    postgresql: "DATE",
    mysql: "DATE",
    mariadb: "DATE",
    sqlite: "TEXT",
    sqlserver: "DATE",
  },
  time: {
    postgresql: "TIME WITHOUT TIME ZONE",
    mysql: "TIME(6)",
    mariadb: "TIME(6)",
    sqlite: "TEXT",
    sqlserver: "TIME(6)",
  },
  timestamp: {
    postgresql: "TIMESTAMP WITHOUT TIME ZONE",
    mysql: "DATETIME(6)",
    mariadb: "DATETIME(6)",
    sqlite: "TEXT",
    sqlserver: "DATETIME2(6)",
  },
  uuid: {
    postgresql: "UUID",
    mysql: "CHAR(36)",
    mariadb: "CHAR(36)",
    sqlite: "TEXT",
    sqlserver: "UNIQUEIDENTIFIER",
  },
  json: {
    postgresql: "JSONB",
    mysql: "JSON",
    mariadb: "JSON",
    sqlite: "TEXT",
    sqlserver: "NVARCHAR(MAX)",
  },
  binary: {
    postgresql: "BYTEA",
    mysql: "LONGBLOB",
    mariadb: "LONGBLOB",
    sqlite: "BLOB",
    sqlserver: "VARBINARY(MAX)",
  },
};

function failure(
  code: ToolError["code"],
  message: string,
  path?: string,
): ToolExecutionResult<GeneratedDdl> {
  return { ok: false, error: { code, message, path } };
}

function columnType(column: DdlColumnDefinition, dialect: DdlDialect) {
  if (column.type === "decimal")
    return `DECIMAL(${column.precision}, ${column.scale})`;
  return typeMappings[column.type][dialect];
}

export function generateDdl(
  request: GenerateDdlRequest,
): ToolExecutionResult<GeneratedDdl> {
  if (!request || typeof request !== "object")
    return failure("INVALID_INPUT", "A DDL request is required.");
  if (!databaseDialects.includes(request.dialect))
    return failure(
      "UNSUPPORTED_VALUE",
      "Select a supported SQL dialect.",
      "dialect",
    );

  const tableName = validateDatabaseIdentifier(
    request.tableName,
    request.dialect,
    "tableName",
  );
  if (!tableName.ok) return tableName;
  if (!Array.isArray(request.columns) || request.columns.length === 0)
    return failure("EMPTY_INPUT", "Add at least one column.", "columns");
  if (request.columns.length > maximumDdlColumns)
    return failure(
      "LIMIT_EXCEEDED",
      `A table cannot contain more than ${maximumDdlColumns} columns.`,
      "columns",
    );

  const names = new Set<string>();
  const normalizedColumns: DdlColumnDefinition[] = [];
  for (const [index, column] of request.columns.entries()) {
    const path = `columns.${index}`;
    if (!column || typeof column !== "object")
      return failure("INVALID_INPUT", "A column definition is required.", path);
    const name = validateDatabaseIdentifier(
      column.name,
      request.dialect,
      `${path}.name`,
    );
    if (!name.ok) return name;
    const comparable = name.value.toLocaleLowerCase("en-US");
    if (names.has(comparable))
      return failure(
        "INVALID_INPUT",
        "Column names must be unique ignoring case.",
        `${path}.name`,
      );
    names.add(comparable);
    if (!logicalTypes.has(column.type))
      return failure(
        "UNSUPPORTED_VALUE",
        "Select a supported logical type.",
        `${path}.type`,
      );
    if (
      typeof column.nullable !== "boolean" ||
      typeof column.primaryKey !== "boolean"
    )
      return failure(
        "INVALID_INPUT",
        "Nullable and primary key values must be boolean.",
        path,
      );
    if (column.primaryKey && column.nullable)
      return failure(
        "INVALID_INPUT",
        "Primary key columns cannot be nullable.",
        `${path}.nullable`,
      );
    if (column.primaryKey) {
      const unsupportedKeyType =
        (request.dialect === "mysql" ||
          request.dialect === "mariadb" ||
          request.dialect === "sqlserver") &&
        (column.type === "text" ||
          column.type === "json" ||
          column.type === "binary");
      if (unsupportedKeyType)
        return failure(
          "UNSUPPORTED_VALUE",
          `${column.type} columns cannot be primary keys for ${request.dialect}.`,
          `${path}.type`,
        );
    }
    if (column.type === "decimal") {
      if (
        !Number.isInteger(column.precision) ||
        !Number.isInteger(column.scale) ||
        column.precision! < 1 ||
        column.precision! > 38 ||
        column.scale! < 0 ||
        column.scale! > column.precision!
      )
        return failure(
          "INVALID_INPUT",
          "Decimal precision must be 1–38 and scale must be 0–precision.",
          path,
        );
    } else if (column.precision !== undefined || column.scale !== undefined) {
      return failure(
        "INVALID_INPUT",
        "Only decimal columns can define precision and scale.",
        path,
      );
    }
    normalizedColumns.push({ ...column, name: name.value });
  }

  const lines = normalizedColumns.map((column) =>
    [
      `  ${quoteDatabaseIdentifier(column.name, request.dialect)}`,
      columnType(column, request.dialect),
      column.nullable ? "NULL" : "NOT NULL",
    ].join(" "),
  );
  const primaryKeys = normalizedColumns.filter((column) => column.primaryKey);
  if (primaryKeys.length)
    lines.push(
      `  PRIMARY KEY (${primaryKeys
        .map((column) => quoteDatabaseIdentifier(column.name, request.dialect))
        .join(", ")})`,
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      dialect: request.dialect,
      sql: `CREATE TABLE ${quoteDatabaseIdentifier(tableName.value, request.dialect)} (\n${lines.join(",\n")}\n);\n`,
      columnCount: normalizedColumns.length,
      primaryKeyColumnCount: primaryKeys.length,
    },
  };
}
