import { describe, expect, it } from "vitest";
import {
  appendDatasets,
  convertColumn,
  exportTabular,
  joinDatasets,
  packageParts,
  parseTabular,
  splitDataset,
} from "./transform";

describe("tabular workflow", () => {
  it.each(["csv", "tsv", "json", "markdown", "sql"] as const)(
    "round-trips %s",
    async (format) => {
      const source = await parseTabular("name,age\nAda,36\nLin,40\n", "csv");
      const artifact = await exportTabular(source.dataset, format, {
        tableName: "people",
      });
      expect(artifact.text).toBeTruthy();
      const parsed = await parseTabular(artifact.text!, format);
      expect(parsed.dataset.rows).toHaveLength(2);
    },
  );
  it("converts empty numeric cells to null", () => {
    const dataset = {
      columns: [{ id: "1", name: "age", type: "auto" as const }],
      rows: [[""], ["   "], ["36"]],
    };
    expect(convertColumn(dataset, 0, "integer").rows).toEqual([
      [null],
      [null],
      [36],
    ]);
    expect(convertColumn(dataset, 0, "number").rows).toEqual([
      [null],
      [null],
      [36],
    ]);
  });

  it("preserves non-escape backslashes in Markdown tables", async () => {
    const parsed = await parseTabular(
      "| path | note |\n| --- | --- |\n| C:\\Users\\Ada | a\\|b |",
      "markdown",
    );
    expect(parsed.dataset.rows).toEqual([["C:\\Users\\Ada", "a|b"]]);
  });

  it("round-trips SQL values containing parentheses and quotes", async () => {
    const dataset = {
      columns: [{ id: "1", name: "note", type: "auto" as const }],
      rows: [["a(b)"], ["a)b"], ["O'Reilly (x)"]],
    };
    const artifact = await exportTabular(dataset, "sql", {
      tableName: "data",
    });
    const parsed = await parseTabular(artifact.text!, "sql");
    expect(parsed.dataset.rows).toEqual([["a(b)"], ["a)b"], ["O'Reilly (x)"]]);
  });

  it("converts columns with row errors", async () => {
    const { dataset } = await parseTabular("age\n36\nold\n", "csv");
    expect(() => convertColumn(dataset, 0, "integer")).toThrow(/Row 2/);
  });
  it("appends and performs all join modes", async () => {
    const left = (await parseTabular("id,name\n1,Ada\n2,Lin\n", "csv")).dataset;
    const right = (await parseTabular("id,team\n1,Tools\n3,Core\n", "csv"))
      .dataset;
    expect(appendDatasets(left, right).rows).toHaveLength(4);
    expect(joinDatasets(left, right, 0, 0, "inner").rows).toHaveLength(1);
    expect(joinDatasets(left, right, 0, 0, "left").rows).toHaveLength(2);
    expect(joinDatasets(left, right, 0, 0, "full").rows).toHaveLength(3);
  });
  it("splits by rows and values and packages ZIP", async () => {
    const dataset = (
      await parseTabular("team,name\nTools,Ada\nCore,Lin\nTools,Zoe\n", "csv")
    ).dataset;
    expect(splitDataset(dataset, { rowCount: 2 })).toHaveLength(2);
    const grouped = splitDataset(dataset, { columnIndex: 0 });
    expect(grouped).toHaveLength(2);
    const artifact = await packageParts(grouped, "csv");
    expect(artifact.fileName).toBe("table-parts.zip");
    expect(artifact.bytes?.byteLength).toBeGreaterThan(0);
  });
  it("writes and reads a multi-sheet XLSX", async () => {
    const dataset = (await parseTabular("name,active\nAda,true\n", "csv"))
      .dataset;
    const artifact = await exportTabular(dataset, "xlsx", {
      sheets: [
        { ...dataset, name: "One" },
        { ...dataset, name: "Two" },
      ],
    });
    const parsed = await parseTabular(artifact.bytes!, "xlsx", {
      sheetName: "Two",
    });
    expect(parsed.sheetNames).toEqual(["One", "Two"]);
    expect(parsed.dataset.rows[0][0]).toBe("Ada");
  });
  it("uses formula cache values and reports the lossy XLSX import", async () => {
    const ExcelJS = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Calculations");
    sheet.addRow(["value"]);
    sheet.addRow([{ formula: "1+1", result: 2 }]);
    const bytes = new Uint8Array(await workbook.xlsx.writeBuffer());
    const parsed = await parseTabular(bytes, "xlsx");
    expect(parsed.dataset.rows[0][0]).toBe(2);
    expect(parsed.warnings?.[0].code).toBe("XLSX_FORMULA_CACHE");
  });
  it("stably resolves sanitized worksheet name collisions", async () => {
    const dataset = (await parseTabular("name\nAda\n", "csv")).dataset;
    const artifact = await exportTabular(dataset, "xlsx", {
      sheets: [
        { ...dataset, name: "people/list" },
        { ...dataset, name: "people?list" },
      ],
    });
    const parsed = await parseTabular(artifact.bytes!, "xlsx");
    expect(parsed.sheetNames).toEqual(["people_list", "people_list-2"]);
  });
});
