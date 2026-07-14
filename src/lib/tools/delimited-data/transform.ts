import { parse, unparse, type ParseError } from "papaparse";

import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type { JsonValue } from "@/lib/tools/data-format/types";
import type {
  DelimitedDataset,
  DelimitedExportFormat,
  DelimitedExportOutput,
  DelimitedFormat,
  DelimitedTransformOptions,
  DelimitedWorkerInput,
  DelimitedWorkerOutput,
} from "./types";

class DelimitedFailure extends Error {
  constructor(public readonly toolError: ToolError) {
    super(toolError.message);
  }
}

function failure(
  code: ToolError["code"],
  message: string,
  location?: ToolError["location"],
): never {
  throw new DelimitedFailure({ code, message, location });
}

function resultOf<Output>(callback: () => Output): ToolExecutionResult<Output> {
  try {
    return { ok: true, value: callback() };
  } catch (error) {
    if (error instanceof DelimitedFailure) {
      return { ok: false, error: error.toolError };
    }
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          error instanceof Error ? error.message : "Unable to process data.",
      },
    };
  }
}

function delimiterFor(format: DelimitedFormat) {
  return format === "csv" ? "," : "\t";
}

function validateColumns(columns: string[], line: number) {
  const seen = new Set<string>();

  columns.forEach((column, index) => {
    if (!column.trim()) {
      failure("INVALID_INPUT", `Header ${index + 1} cannot be empty.`, {
        line,
        column: 1,
      });
    }
    if (seen.has(column)) {
      failure("INVALID_INPUT", `Duplicate header "${column}".`, {
        line,
        column: 1,
      });
    }
    seen.add(column);
  });
}

function validateRows(rows: string[][], width: number, lines: number[]) {
  rows.forEach((row, index) => {
    if (row.length !== width) {
      failure(
        "INVALID_INPUT",
        `Row has ${row.length} columns; expected ${width}.`,
        { line: lines[index], column: 1 },
      );
    }
  });
}

function newlineCount(value: string) {
  return value.match(/\r\n?|\n/g)?.length ?? 0;
}

function isUnquotedBlankRecord(value: string) {
  return /^[\t\v\f ]*(?:\r\n?|\n)?$/.test(value);
}

export function parseDelimited(
  text: string,
  format: DelimitedFormat,
  hasHeader: boolean,
): ToolExecutionResult<DelimitedDataset> {
  return resultOf(() => {
    const input = text.startsWith("\uFEFF") ? text.slice(1) : text;
    if (!input.trim()) {
      failure("EMPTY_INPUT", "Input is empty.");
    }

    const rawRows: string[][] = [];
    const rowLines: number[] = [];
    const parseErrors: { error: ParseError; line: number }[] = [];
    let cursor = 0;
    let line = 1;

    parse<string[]>(input, {
      delimiter: delimiterFor(format),
      quoteChar: '"',
      escapeChar: '"',
      dynamicTyping: false,
      header: false,
      skipEmptyLines: false,
      step(results) {
        const record = input.slice(cursor, results.meta.cursor);
        const recordLine = line;
        cursor = results.meta.cursor;
        line += newlineCount(record);
        parseErrors.push(
          ...results.errors.map((error) => ({ error, line: recordLine })),
        );
        if (isUnquotedBlankRecord(record)) return;
        rawRows.push(results.data);
        rowLines.push(recordLine);
      },
    });
    const parseError = parseErrors[0];
    if (parseError) {
      failure("INVALID_INPUT", parseError.error.message, {
        line: parseError.line,
        column: 1,
      });
    }

    if (rawRows.length === 0 || rawRows[0].length === 0) {
      failure("EMPTY_INPUT", "Input does not contain any rows.");
    }

    if (hasHeader) {
      const columns = rawRows[0];
      validateColumns(columns, rowLines[0]);
      const rows = rawRows.slice(1);
      validateRows(rows, columns.length, rowLines.slice(1));
      return { columns, rows, hasHeader: true };
    }

    const width = rawRows[0].length;
    validateRows(rawRows, width, rowLines);
    return {
      columns: Array.from(
        { length: width },
        (_, index) => `Column ${index + 1}`,
      ),
      rows: rawRows,
      hasHeader: false,
    };
  });
}

function compareRows(
  left: { row: string[]; index: number },
  right: { row: string[]; index: number },
  columnIndex: number,
  direction: "asc" | "desc",
) {
  const leftValue = (left.row[columnIndex] ?? "").toLocaleLowerCase();
  const rightValue = (right.row[columnIndex] ?? "").toLocaleLowerCase();
  const compared = leftValue < rightValue ? -1 : leftValue > rightValue ? 1 : 0;
  return (
    (direction === "asc" ? compared : -compared) || left.index - right.index
  );
}

export function transformDelimited(
  dataset: DelimitedDataset,
  options: DelimitedTransformOptions,
): ToolExecutionResult<DelimitedDataset> {
  return resultOf(() => {
    let rows = dataset.rows;

    if (options.deduplicate) {
      const seen = new Set<string>();
      rows = rows.filter((row) => {
        const key = JSON.stringify(row);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    const query = options.query.toLocaleLowerCase();
    if (query) {
      rows = rows.filter((row) =>
        row.some((value) => value.toLocaleLowerCase().includes(query)),
      );
    }

    if (options.sort) {
      const { columnIndex, direction } = options.sort;
      if (columnIndex < 0 || columnIndex >= dataset.columns.length) {
        failure("INVALID_INPUT", "The selected sort column does not exist.");
      }
      rows = rows
        .map((row, index) => ({ row, index }))
        .sort((left, right) => compareRows(left, right, columnIndex, direction))
        .map(({ row }) => row);
    }

    return { ...dataset, rows };
  });
}

function normalizeOutput(text: string) {
  return `${text.replace(/\r\n?/g, "\n").replace(/\n+$/, "")}\n`;
}

function markdownCell(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\r\n?|\n/g, "<br>");
}

function exportMetadata(format: DelimitedExportFormat) {
  switch (format) {
    case "csv":
      return { fileName: "formatted.csv", mimeType: "text/csv" };
    case "tsv":
      return {
        fileName: "formatted.tsv",
        mimeType: "text/tab-separated-values",
      };
    case "json":
      return { fileName: "formatted.json", mimeType: "application/json" };
    case "markdown":
      return { fileName: "formatted.md", mimeType: "text/markdown" };
  }
}

function exportDatasetText(
  dataset: DelimitedDataset,
  targetFormat: DelimitedExportFormat,
) {
  if (targetFormat === "json") {
    const value = dataset.hasHeader
      ? dataset.rows.map((row) =>
          Object.fromEntries(
            dataset.columns.map((column, index) => [column, row[index] ?? ""]),
          ),
        )
      : dataset.rows;
    return `${JSON.stringify(value, null, 2)}\n`;
  }

  if (targetFormat === "markdown") {
    const header = `| ${dataset.columns.map(markdownCell).join(" | ")} |`;
    const separator = `| ${dataset.columns.map(() => "---").join(" | ")} |`;
    const rows = dataset.rows.map(
      (row) => `| ${row.map(markdownCell).join(" | ")} |`,
    );
    return `${[header, separator, ...rows].join("\n")}\n`;
  }

  const config = {
    delimiter: delimiterFor(targetFormat),
    newline: "\n",
    quoteChar: '"',
    escapeChar: '"',
    header: dataset.hasHeader,
    escapeFormulae: true,
  } as const;
  const text = dataset.hasHeader
    ? unparse({ fields: dataset.columns, data: dataset.rows }, config)
    : unparse(dataset.rows, config);
  return normalizeOutput(text);
}

export function exportDelimited(
  dataset: DelimitedDataset,
  targetFormat: DelimitedExportFormat,
): ToolExecutionResult<DelimitedExportOutput> {
  return resultOf(() => ({
    text: exportDatasetText(dataset, targetFormat),
    format: targetFormat,
    ...exportMetadata(targetFormat),
  }));
}

function isJsonObject(value: JsonValue): value is Record<string, JsonValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonCell(value: JsonValue, path: string) {
  if (value === null) return "";
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }
  failure(
    "UNSUPPORTED_VALUE",
    `Delimited output cannot represent a nested value at ${path}.`,
  );
}

export function jsonToDelimited(
  value: JsonValue,
  targetFormat: DelimitedFormat,
): ToolExecutionResult<DelimitedExportOutput> {
  return resultOf(() => {
    if (!Array.isArray(value) || value.length === 0) {
      failure(
        "UNSUPPORTED_VALUE",
        "Delimited output requires a non-empty array of objects or arrays.",
      );
    }

    let dataset: DelimitedDataset;
    if (value.every(isJsonObject)) {
      const columns: string[] = [];
      const seen = new Set<string>();
      for (const row of value) {
        for (const column of Object.keys(row)) {
          if (!seen.has(column)) {
            seen.add(column);
            columns.push(column);
          }
        }
      }
      if (columns.length === 0) {
        failure(
          "UNSUPPORTED_VALUE",
          "Delimited output requires at least one column.",
        );
      }
      dataset = {
        columns,
        rows: value.map((row, rowIndex) =>
          columns.map((column) =>
            Object.prototype.hasOwnProperty.call(row, column)
              ? jsonCell(row[column], `$[${rowIndex}].${column}`)
              : "",
          ),
        ),
        hasHeader: true,
      };
    } else if (value.every(Array.isArray)) {
      const width = value[0].length;
      if (width === 0) {
        failure(
          "UNSUPPORTED_VALUE",
          "Delimited output requires at least one column.",
        );
      }
      const rows = value.map((row, rowIndex) => {
        if (row.length !== width) {
          failure(
            "UNSUPPORTED_VALUE",
            `Row ${rowIndex + 1} has ${row.length} columns; expected ${width}.`,
          );
        }
        return row.map((cell, columnIndex) =>
          jsonCell(cell, `$[${rowIndex}][${columnIndex}]`),
        );
      });
      dataset = {
        columns: Array.from(
          { length: width },
          (_, index) => `Column ${index + 1}`,
        ),
        rows,
        hasHeader: false,
      };
    } else {
      failure(
        "UNSUPPORTED_VALUE",
        "Delimited output cannot mix objects, arrays, or scalar rows.",
      );
    }

    return {
      text: exportDatasetText(dataset, targetFormat),
      format: targetFormat,
      ...exportMetadata(targetFormat),
    };
  });
}

export function executeDelimited(
  input: DelimitedWorkerInput,
): ToolExecutionResult<DelimitedWorkerOutput> {
  switch (input.kind) {
    case "parse": {
      const result = parseDelimited(input.text, input.format, input.hasHeader);
      return result.ok
        ? { ok: true, value: { kind: "dataset", dataset: result.value } }
        : result;
    }
    case "transform": {
      const result = transformDelimited(input.dataset, input.options);
      return result.ok
        ? { ok: true, value: { kind: "dataset", dataset: result.value } }
        : result;
    }
    case "export": {
      const result = exportDelimited(input.dataset, input.targetFormat);
      return result.ok
        ? { ok: true, value: { kind: "export", output: result.value } }
        : result;
    }
  }
}
