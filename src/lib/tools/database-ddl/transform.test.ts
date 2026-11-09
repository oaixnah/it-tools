import { describe, expect, it } from "vitest";
import {
  defaultDecimalPrecision,
  defaultDecimalScale,
  generateDdl,
  maximumDdlColumns,
} from "./transform";
import type {
  DdlColumnDefinition,
  DdlDialect,
  DdlLogicalType,
  GenerateDdlRequest,
} from "./types";

function column(
  overrides: Partial<DdlColumnDefinition> = {},
): DdlColumnDefinition {
  return {
    name: "value",
    type: "text",
    nullable: true,
    primaryKey: false,
    ...overrides,
  };
}

function generate(
  dialect: DdlDialect,
  columns: DdlColumnDefinition[] = [column()],
  tableName = "records",
) {
  return generateDdl({ dialect, tableName, columns });
}

function sql(result: ReturnType<typeof generateDdl>) {
  if (!result.ok) throw new Error(result.error.message);
  return result.value.sql;
}

describe("SQL DDL generation", () => {
  it.each([
    [
      "postgresql",
      [
        "TEXT",
        "INTEGER",
        "DECIMAL(18, 2)",
        "BOOLEAN",
        "DATE",
        "TIME WITHOUT TIME ZONE",
        "TIMESTAMP WITHOUT TIME ZONE",
        "UUID",
        "JSONB",
        "BYTEA",
      ],
    ],
    [
      "mysql",
      [
        "TEXT",
        "INT",
        "DECIMAL(18, 2)",
        "BOOLEAN",
        "DATE",
        "TIME(6)",
        "DATETIME(6)",
        "CHAR(36)",
        "JSON",
        "LONGBLOB",
      ],
    ],
    [
      "mariadb",
      [
        "TEXT",
        "INT",
        "DECIMAL(18, 2)",
        "BOOLEAN",
        "DATE",
        "TIME(6)",
        "DATETIME(6)",
        "CHAR(36)",
        "JSON",
        "LONGBLOB",
      ],
    ],
    [
      "sqlite",
      [
        "TEXT",
        "INTEGER",
        "DECIMAL(18, 2)",
        "INTEGER",
        "TEXT",
        "TEXT",
        "TEXT",
        "TEXT",
        "TEXT",
        "BLOB",
      ],
    ],
    [
      "sqlserver",
      [
        "NVARCHAR(MAX)",
        "INT",
        "DECIMAL(18, 2)",
        "BIT",
        "DATE",
        "TIME(6)",
        "DATETIME2(6)",
        "UNIQUEIDENTIFIER",
        "NVARCHAR(MAX)",
        "VARBINARY(MAX)",
      ],
    ],
  ] as const)("maps every logical type for %s", (dialect, mappings) => {
    const types: DdlLogicalType[] = [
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
    ];
    const result = generate(
      dialect,
      types.map((type, index) =>
        column({
          name: `field_${index}`,
          type,
          ...(type === "decimal"
            ? {
                precision: defaultDecimalPrecision,
                scale: defaultDecimalScale,
              }
            : {}),
        }),
      ),
    );
    const output = sql(result);
    mappings.forEach((_, index) => expect(output).toContain(`field_${index}`));
    expect(
      output
        .split("\n")
        .slice(1, -2)
        .map((line) =>
          line.replace(
            /^\s*(?:["`][^"`]+["`]|\[[^\]]+\])\s+(.+?)\s+NULL,?$/u,
            "$1",
          ),
        ),
    ).toEqual(mappings);
  });

  it("quotes reserved words and escapes each dialect delimiter", () => {
    expect(
      sql(generate("postgresql", [column({ name: 'a"b' })], "order")),
    ).toBe('CREATE TABLE "order" (\n  "a""b" TEXT NULL\n);\n');
    expect(sql(generate("mysql", [column({ name: "a`b" })], "select"))).toBe(
      "CREATE TABLE `select` (\n  `a``b` TEXT NULL\n);\n",
    );
    expect(sql(generate("sqlserver", [column({ name: "a]b" })], "user"))).toBe(
      "CREATE TABLE [user] (\n  [a]]b] NVARCHAR(MAX) NULL\n);\n",
    );
  });

  it.each(["mysql", "mariadb", "sqlserver"] as const)(
    "rejects large unsupported primary key types for %s",
    (dialect) => {
      for (const type of ["text", "json", "binary"] as const) {
        expect(
          generate(dialect, [
            column({ type, primaryKey: true, nullable: false }),
          ]),
        ).toMatchObject({
          ok: false,
          error: { code: "UNSUPPORTED_VALUE", path: "columns.0.type" },
        });
      }
    },
  );

  it("emits explicit nullability and an ordered table-level composite key", () => {
    const result = generate("postgresql", [
      column({
        name: "tenant_id",
        type: "integer",
        nullable: false,
        primaryKey: true,
      }),
      column({
        name: "record_id",
        type: "uuid",
        nullable: false,
        primaryKey: true,
      }),
      column({ name: "description" }),
    ]);
    expect(result).toEqual({
      ok: true,
      value: {
        schemaVersion: 1,
        dialect: "postgresql",
        sql:
          'CREATE TABLE "records" (\n' +
          '  "tenant_id" INTEGER NOT NULL,\n' +
          '  "record_id" UUID NOT NULL,\n' +
          '  "description" TEXT NULL,\n' +
          '  PRIMARY KEY ("tenant_id", "record_id")\n' +
          ");\n",
        columnCount: 3,
        primaryKeyColumnCount: 2,
      },
    });
  });

  it.each([
    ["tableName", { tableName: " " }],
    ["columns", { columns: [] }],
    ["columns.1.name", { columns: [column(), column({ name: "VALUE" })] }],
    ["columns.0.name", { columns: [column({ name: "bad\u0000name" })] }],
    [
      "columns.0.nullable",
      { columns: [column({ nullable: true, primaryKey: true })] },
    ],
    [
      "columns.0",
      {
        columns: [
          column({
            type: "decimal",
            precision: 39,
            scale: 2,
          }),
        ],
      },
    ],
    ["columns.0", { columns: [column({ precision: 18, scale: 2 })] }],
  ] as const)("rejects invalid input at %s", (path, override) => {
    const request: GenerateDdlRequest = {
      dialect: "postgresql",
      tableName: "records",
      columns: [column()],
      ...(override as Partial<GenerateDdlRequest>),
    };
    const result = generateDdl(request);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.path).toBe(path);
  });

  it("enforces dialect identifier limits", () => {
    expect(generate("postgresql", [column()], "a".repeat(63)).ok).toBe(true);
    expect(generate("postgresql", [column()], "é".repeat(32)).ok).toBe(false);
    expect(generate("mysql", [column()], "界".repeat(64)).ok).toBe(true);
    expect(generate("mariadb", [column()], "界".repeat(65)).ok).toBe(false);
    expect(generate("sqlite", [column()], "a".repeat(129)).ok).toBe(false);
    expect(generate("sqlserver", [column()], "a".repeat(129)).ok).toBe(false);
  });

  it("accepts 256 columns and rejects the 257th", () => {
    const columns = Array.from({ length: maximumDdlColumns }, (_, index) =>
      column({ name: `field_${index}` }),
    );
    expect(generate("sqlite", columns).ok).toBe(true);
    const result = generate("sqlite", [
      ...columns,
      column({ name: "one_too_many" }),
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("LIMIT_EXCEEDED");
  });
});
