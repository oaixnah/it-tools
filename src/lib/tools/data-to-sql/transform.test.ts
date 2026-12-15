import { describe, expect, it } from "vitest";
import { databaseDialects } from "@/lib/tools/database/types";
import { executeTabularTask } from "@/lib/tools/tabular/transform";
import type { TabularDataset } from "@/lib/tools/tabular/types";
import {
  generateDataSqlFromDataset,
  maximumDataToSqlCells,
  maximumDataToSqlColumns,
  maximumDataToSqlInputBytes,
  maximumDataToSqlOutputBytes,
  maximumDataToSqlRows,
} from "./transform";
import type { DataToSqlRequest } from "./types";

function request(overrides: Partial<DataToSqlRequest> = {}): DataToSqlRequest {
  return {
    dialect: "postgresql",
    inputFormat: "csv",
    source: "name,active\nAda,true\n",
    tableName: "people",
    hasHeader: true,
    textMode: "preserve",
    rowsPerStatement: 100,
    ...overrides,
  };
}

async function generate(overrides: Partial<DataToSqlRequest> = {}) {
  return executeTabularTask({
    kind: "data-to-sql",
    request: request(overrides),
  });
}

describe("Data to SQL", () => {
  it.each(databaseDialects)(
    "quotes identifiers and literals for %s",
    async (dialect) => {
      const result = await generate({
        dialect,
        tableName: dialect === "sqlserver" ? "ta]ble" : 'ta"ble',
        inputFormat: "json",
        source: JSON.stringify([{ "na'me": "O'Reilly 世界", active: true }]),
      });
      expect(result.ok).toBe(true);
      if (!result.ok || result.value.kind !== "generated-sql") return;
      const sql = result.value.result.sql;
      expect(sql).toContain("O''Reilly 世界");
      if (dialect === "mysql" || dialect === "mariadb")
        expect(sql).toContain('`ta"ble`');
      else if (dialect === "sqlserver") {
        expect(sql).toContain("[ta]]ble]");
        expect(sql).toContain("N'O''Reilly 世界'");
        expect(sql).toContain(", 1)");
      } else expect(sql).toContain('"ta""ble"');
    },
  );

  it("doubles backslashes for MySQL and MariaDB string literals", async () => {
    for (const dialect of ["mysql", "mariadb"] as const) {
      const result = await generate({
        dialect,
        inputFormat: "json",
        source: JSON.stringify([["C:\\new\\table", "\\d+"]]),
      });
      expect(result.ok).toBe(true);
      if (!result.ok || result.value.kind !== "generated-sql") continue;
      expect(result.value.result.sql).toContain("'C:\\\\new\\\\table'");
      expect(result.value.result.sql).toContain("'\\\\d+'");
    }

    const postgres = await generate({
      dialect: "postgresql",
      inputFormat: "json",
      source: JSON.stringify([["C:\\new\\table"]]),
    });
    expect(postgres.ok).toBe(true);
    if (postgres.ok && postgres.value.kind === "generated-sql") {
      expect(postgres.value.result.sql).toContain("'C:\\new\\table'");
      expect(postgres.value.result.sql).not.toContain("'C:\\\\new\\\\table'");
    }
  });

  it("preserves delimited text by default and strictly recognizes primitives on request", async () => {
    const source = "value\nnull\ntrue\nTRUE\n-12.5e2\n001\n text \n\n";
    const preserved = await generate({ source });
    expect(preserved.ok).toBe(true);
    if (preserved.ok && preserved.value.kind === "generated-sql") {
      expect(preserved.value.result.sql).toContain("('null')");
      expect(preserved.value.result.sql).toContain("('true')");
      expect(preserved.value.result.sql).toContain("('TRUE')");
    }
    const strict = await generate({ source, textMode: "strict" });
    expect(strict.ok).toBe(true);
    if (strict.ok && strict.value.kind === "generated-sql") {
      expect(strict.value.result.sql).toContain("(NULL)");
      expect(strict.value.result.sql).toContain("(TRUE)");
      expect(strict.value.result.sql).toContain("('TRUE')");
      expect(strict.value.result.sql).toContain("(-1250)");
      expect(strict.value.result.sql).toContain("('001')");
      expect(strict.value.result.sql).toContain("(' text ')");
    }
  });

  it("preserves JSON primitives, first-seen columns, and missing values", async () => {
    const result = await generate({
      inputFormat: "json",
      source: '[{"name":"Ada","score":1.5},{"active":false,"name":"Lin"}]',
      rowsPerStatement: 1,
    });
    expect(result.ok).toBe(true);
    if (!result.ok || result.value.kind !== "generated-sql") return;
    expect(result.value.result).toMatchObject({
      rowCount: 2,
      columnCount: 3,
      statementCount: 2,
    });
    expect(result.value.result.sql).toContain('("name", "score", "active")');
    expect(result.value.result.sql).toContain("('Ada', 1.5, NULL)");
    expect(result.value.result.sql).toContain("('Lin', NULL, FALSE)");
  });

  it("uses stable generated columns without a delimited header", async () => {
    const result = await generate({
      hasHeader: false,
      source: "Ada,36\nLin,40\n",
    });
    expect(result.ok).toBe(true);
    if (result.ok && result.value.kind === "generated-sql")
      expect(result.value.result.sql).toContain('("column_1", "column_2")');
  });

  it("parses TSV and JSON array rows with stable generated columns", async () => {
    const tsv = await generate({
      inputFormat: "tsv",
      source: "name\tvalue\nAda\t1\n",
      textMode: "strict",
    });
    expect(tsv.ok).toBe(true);
    const json = await generate({
      inputFormat: "json",
      source: '[["Ada",1],["Lin",2]]',
    });
    expect(json.ok).toBe(true);
    if (json.ok && json.value.kind === "generated-sql")
      expect(json.value.result.sql).toContain('("column_1", "column_2")');
  });

  it.each([
    ["nested JSON", { inputFormat: "json", source: '[{"value":{"x":1}}]' }],
    ["mixed JSON", { inputFormat: "json", source: '[[1],{"value":2}]' }],
    ["unsafe integer", { inputFormat: "json", source: "[[9007199254740992]]" }],
    ["NUL text", { inputFormat: "json", source: '[["\\u0000"]]' }],
    ["duplicate columns", { source: "name,name\nAda,Lin\n" }],
    ["case-insensitive duplicate columns", { source: "Name,name\nAda,Lin\n" }],
    ["blank source column", { source: "name, \nAda,Lin\n" }],
  ] as const)("rejects %s", async (_label, overrides) => {
    const result = await generate(overrides);
    expect(result.ok).toBe(false);
  });

  it("enforces request and dataset resource limits", async () => {
    const oversized = await generate({
      source: "x".repeat(maximumDataToSqlInputBytes + 1),
    });
    expect(oversized).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "source" },
    });

    const columns = Array.from(
      { length: maximumDataToSqlColumns + 1 },
      (_, index) => ({
        id: String(index),
        name: `c${index}`,
        type: "auto" as const,
      }),
    );
    const wide = generateDataSqlFromDataset(request(), {
      columns,
      rows: [columns.map(() => "x")],
    });
    expect(wide).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });

    const dataset: TabularDataset = {
      columns: [{ id: "1", name: "value", type: "auto" }],
      rows: Array.from({ length: maximumDataToSqlRows + 1 }, () => ["x"]),
    };
    expect(generateDataSqlFromDataset(request(), dataset)).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });

    const cellLimitColumns = Array.from({ length: 101 }, (_, index) => ({
      id: String(index),
      name: `c${index}`,
      type: "auto" as const,
    }));
    const cellLimitRow = cellLimitColumns.map(() => "");
    const cellLimitRows = Math.floor(maximumDataToSqlCells / 101) + 1;
    expect(
      generateDataSqlFromDataset(request(), {
        columns: cellLimitColumns,
        rows: Array.from({ length: cellLimitRows }, () => cellLimitRow),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });

    const outputColumns = Array.from({ length: 100 }, (_, index) => ({
      id: String(index),
      name: `c${index}_`.padEnd(128, "x"),
      type: "auto" as const,
    }));
    const outputRow = outputColumns.map(() => "");
    const outputLimit = generateDataSqlFromDataset(
      request({ dialect: "sqlserver", rowsPerStatement: 1 }),
      {
        columns: outputColumns,
        rows: Array.from({ length: 700 }, () => outputRow),
      },
    );
    expect(maximumDataToSqlOutputBytes).toBe(8 * 1024 * 1024);
    expect(outputLimit).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
  });

  it("validates table, batch, empty, malformed, and row-width inputs", async () => {
    expect(await generate({ tableName: "" })).toMatchObject({
      ok: false,
      error: { path: "tableName" },
    });
    expect(await generate({ rowsPerStatement: 0 })).toMatchObject({
      ok: false,
      error: { path: "rowsPerStatement" },
    });
    expect(await generate({ rowsPerStatement: 1_001 })).toMatchObject({
      ok: false,
      error: { path: "rowsPerStatement" },
    });
    expect(await generate({ source: "" })).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT" },
    });
    expect(await generate({ inputFormat: "json", source: "{" })).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    const uneven: TabularDataset = {
      columns: [{ id: "1", name: "value", type: "auto" }],
      rows: [["a", "b"]],
    };
    expect(generateDataSqlFromDataset(request(), uneven)).toMatchObject({
      ok: false,
      error: { path: "rows.0" },
    });
  });
});
