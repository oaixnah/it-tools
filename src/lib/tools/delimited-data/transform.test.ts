import { describe, expect, it } from "vitest";

import {
  executeDelimited,
  exportDelimited,
  jsonToDelimited,
  parseDelimited,
  transformDelimited,
} from "./transform";
import { dataFormatExamples } from "@/lib/tools/data-format/examples";
import type { DelimitedDataset } from "./types";

function valueOf<T>(result: { ok: true; value: T } | { ok: false }) {
  if (!result.ok) throw new Error("Expected a successful result.");
  return result.value;
}

const dataset: DelimitedDataset = {
  columns: ["name", "team"],
  rows: [
    ["Zoe", "Core"],
    ["Ada", "Tools"],
    ["Ada", "Tools"],
    ["Lin", "Core"],
  ],
  hasHeader: true,
};

describe("delimited data transforms", () => {
  it.each(["csv", "tsv"] as const)(
    "validates and exports the built-in %s example to every target",
    (format) => {
      const parsed = valueOf(
        parseDelimited(dataFormatExamples[format], format, true),
      );
      for (const target of ["csv", "tsv", "json", "markdown"] as const) {
        expect(exportDelimited(parsed, target).ok).toBe(true);
      }
    },
  );

  it("parses quoted CSV fields, embedded newlines, BOM, and string values", () => {
    const parsed = valueOf(
      parseDelimited(
        '\uFEFFname,note,code,enabled\nAda,"hello,\nworld",001,true\n',
        "csv",
        true,
      ),
    );

    expect(parsed).toEqual({
      columns: ["name", "note", "code", "enabled"],
      rows: [["Ada", "hello,\nworld", "001", "true"]],
      hasHeader: true,
    });
  });

  it("parses headerless TSV and creates display columns", () => {
    expect(
      valueOf(parseDelimited("one\ttwo\nthree\tfour\n", "tsv", false)),
    ).toEqual({
      columns: ["Column 1", "Column 2"],
      rows: [
        ["one", "two"],
        ["three", "four"],
      ],
      hasHeader: false,
    });
  });

  it("allows a header-only dataset and skips completely blank lines", () => {
    expect(valueOf(parseDelimited("name,value\n \t \n", "csv", true))).toEqual({
      columns: ["name", "value"],
      rows: [],
      hasHeader: true,
    });
  });

  it("preserves quoted whitespace records while ignoring unquoted blank lines", () => {
    expect(
      valueOf(parseDelimited('value\n  \n" "\n"\n"\n', "csv", true)),
    ).toEqual({
      columns: ["value"],
      rows: [[" "], ["\n"]],
      hasHeader: true,
    });
  });

  it("reports the physical line after blank and multiline records", () => {
    const result = parseDelimited(
      'name,note\n\nAda,"one\ntwo"\nLin\n',
      "csv",
      true,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.location?.line).toBe(5);
  });

  it("rejects empty, duplicate, malformed, and ragged input", () => {
    for (const text of [
      "  \n",
      "name,name\nAda,Tools\n",
      ",team\nAda,Tools\n",
      "name,team\nAda\n",
      'name,note\nAda,"unfinished\n',
    ]) {
      const result = parseDelimited(text, "csv", true);
      expect(result.ok, text).toBe(false);
      if (!result.ok) {
        expect(["EMPTY_INPUT", "INVALID_INPUT"]).toContain(result.error.code);
      }
    }
  });

  it("deduplicates, filters, and stably sorts in the defined order", () => {
    const transformed = valueOf(
      transformDelimited(dataset, {
        query: "core",
        deduplicate: true,
        sort: { columnIndex: 0, direction: "asc" },
      }),
    );

    expect(transformed.rows).toEqual([
      ["Lin", "Core"],
      ["Zoe", "Core"],
    ]);
    expect(dataset.rows).toHaveLength(4);
  });

  it("uses a stable case-insensitive string sort", () => {
    const transformed = valueOf(
      transformDelimited(
        {
          ...dataset,
          rows: [
            ["ada", "1"],
            ["Ada", "2"],
            ["bob", "3"],
          ],
        },
        {
          query: "",
          deduplicate: false,
          sort: { columnIndex: 0, direction: "asc" },
        },
      ),
    );
    expect(transformed.rows.map((row) => row[1])).toEqual(["1", "2", "3"]);
  });

  it("exports object and array JSON according to header mode", () => {
    const withHeader = valueOf(exportDelimited(dataset, "json"));
    expect(JSON.parse(withHeader.text)[0]).toEqual({
      name: "Zoe",
      team: "Core",
    });
    expect(withHeader.fileName).toBe("formatted.json");

    const withoutHeader = valueOf(
      exportDelimited({ ...dataset, hasHeader: false }, "json"),
    );
    expect(JSON.parse(withoutHeader.text)[0]).toEqual(["Zoe", "Core"]);
  });

  it("escapes Markdown pipes, backslashes, and line breaks", () => {
    const output = valueOf(
      exportDelimited(
        {
          columns: ["name", "note"],
          rows: [["A|B", "one\\two\nthree"]],
          hasHeader: true,
        },
        "markdown",
      ),
    );
    expect(output.text).toContain("A\\|B");
    expect(output.text).toContain("one\\\\two<br>three");
    expect(output.fileName).toBe("formatted.md");
  });

  it("writes canonical CSV and TSV with formula protection", () => {
    const unsafe = {
      columns: ["formula", "text"],
      rows: [["=2+2", "a,b"]],
      hasHeader: true,
    } satisfies DelimitedDataset;
    const csv = valueOf(exportDelimited(unsafe, "csv"));
    const tsv = valueOf(exportDelimited(unsafe, "tsv"));

    expect(csv.text).toContain("'=2+2");
    expect(csv.text).toContain('"a,b"');
    expect(csv.text).not.toContain("\r");
    expect(tsv.text).toContain("\t");
    expect(tsv.mimeType).toBe("text/tab-separated-values");
  });

  it("converts JSON object arrays using first-seen column order", () => {
    const output = valueOf(
      jsonToDelimited(
        [
          { name: "Ada", code: "001" },
          { name: "Lin", enabled: true, code: null },
        ],
        "csv",
      ),
    );
    expect(output.text).toBe("name,code,enabled\nAda,001,\nLin,,true\n");
  });

  it("converts equal-width JSON arrays without a header", () => {
    const output = valueOf(
      jsonToDelimited(
        [
          ["Ada", 1],
          ["Lin", false],
        ],
        "tsv",
      ),
    );
    expect(output.text).toBe("Ada\t1\nLin\tfalse\n");
  });

  it("rejects empty, mixed, ragged, and nested JSON rows", () => {
    for (const value of [
      [],
      [{ name: "Ada" }, ["Lin"]],
      [["Ada"], ["Lin", "Tools"]],
      [{ name: { nested: true } }],
    ]) {
      const result = jsonToDelimited(value, "csv");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("UNSUPPORTED_VALUE");
    }
  });

  it("dispatches parse, transform, and export worker operations", () => {
    const parsed = valueOf(
      executeDelimited({
        kind: "parse",
        text: "name\nAda\n",
        format: "csv",
        hasHeader: true,
      }),
    );
    expect(parsed.kind).toBe("dataset");

    const exported = valueOf(
      executeDelimited({ kind: "export", dataset, targetFormat: "json" }),
    );
    expect(exported.kind).toBe("export");
  });
});
