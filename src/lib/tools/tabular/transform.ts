import { parse, unparse } from "papaparse";
import { zipSync, strToU8 } from "fflate";
import type {
  JoinType,
  TabularArtifact,
  TabularCell,
  TabularColumn,
  TabularColumnType,
  TabularDataset,
  TabularFormat,
  TabularTask,
  TabularTaskOutput,
} from "./types";
import type { ToolExecutionResult, ToolWarning } from "@/lib/tools/types";
import {
  generateDataSqlFromDataset,
  maximumDataToSqlInputBytes,
} from "@/lib/tools/data-to-sql/transform";

export const MAX_INPUT_BYTES = 50 * 1024 * 1024;
export const MAX_CELLS = 1_000_000;
export const MAX_SPLIT_PARTS = 500;

function checkLimits(dataset: TabularDataset) {
  if (dataset.columns.length * dataset.rows.length > MAX_CELLS)
    throw new Error("Table exceeds the 1,000,000 cell limit.");
}
function columns(
  names: string[],
  preserveSourceNames = false,
): TabularColumn[] {
  if (preserveSourceNames)
    return names.map((name, index) => ({
      id: `column-${index + 1}`,
      name,
      type: "auto",
    }));
  const seen = new Map<string, number>();
  return names.map((raw, index) => {
    const base = raw.trim() || `Column ${index + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return {
      id: `column-${index + 1}`,
      name: count ? `${base}_${count + 1}` : base,
      type: "auto",
    };
  });
}
function checkWidth(dataset: TabularDataset) {
  dataset.rows.forEach((row, index) => {
    if (row.length !== dataset.columns.length)
      throw new Error(
        `Row ${index + 1} has ${row.length} cells; expected ${dataset.columns.length}.`,
      );
  });
  checkLimits(dataset);
  return dataset;
}
function asCell(value: unknown): TabularCell {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return value;
  if (value instanceof Date) return value.toISOString();
  throw new Error("Nested values cannot be represented as table cells.");
}

function parseDelimitedText(
  text: string,
  delimiter: string,
  hasHeader: boolean,
  preserveSourceNames = false,
): TabularDataset {
  const result = parse<string[]>(text.replace(/^\uFEFF/, ""), {
    delimiter,
    skipEmptyLines: true,
  });
  if (result.errors.length) throw new Error(result.errors[0].message);
  const raw = result.data;
  if (!raw.length) throw new Error("Input is empty.");
  const header = hasHeader
    ? raw[0]
    : raw[0].map((_, index) => `Column ${index + 1}`);
  return checkWidth({
    columns: columns(header, preserveSourceNames && hasHeader),
    rows: (hasHeader ? raw.slice(1) : raw).map((row) => row.map(asCell)),
  });
}
function parseJson(text: string, preserveSourceNames = false): TabularDataset {
  const value = JSON.parse(text) as unknown;
  if (!Array.isArray(value) || !value.length)
    throw new Error("JSON table input must be a non-empty array.");
  if (value.every((row) => Array.isArray(row))) {
    const width = (value[0] as unknown[]).length;
    return checkWidth({
      columns: columns(
        Array.from({ length: width }, (_, index) => `Column ${index + 1}`),
      ),
      rows: value.map((row) => (row as unknown[]).map(asCell)),
    });
  }
  if (
    !value.every(
      (row) => typeof row === "object" && row !== null && !Array.isArray(row),
    )
  )
    throw new Error("JSON rows cannot mix objects, arrays, and scalar values.");
  const names = [
    ...new Set(
      value.flatMap((row) => Object.keys(row as Record<string, unknown>)),
    ),
  ];
  return checkWidth({
    columns: columns(names, preserveSourceNames),
    rows: value.map((row) =>
      names.map((name) =>
        asCell((row as Record<string, unknown>)[name] ?? null),
      ),
    ),
  });
}
function markdownCells(line: string) {
  const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let cell = "";
  let escaped = false;
  for (const char of body) {
    if (escaped) {
      cell += char === "|" || char === "\\" ? char : `\\${char}`;
      escaped = false;
    } else if (char === "\\") escaped = true;
    else if (char === "|") {
      cells.push(cell.trim().replace(/<br\s*\/?>/gi, "\n"));
      cell = "";
    } else cell += char;
  }
  if (escaped) cell += "\\";
  cells.push(cell.trim().replace(/<br\s*\/?>/gi, "\n"));
  return cells;
}
function parseMarkdown(text: string): TabularDataset {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2)
    throw new Error("Markdown table requires a header and separator row.");
  const header = markdownCells(lines[0]);
  const separator = markdownCells(lines[1]);
  if (
    separator.length !== header.length ||
    !separator.every((cell) => /^:?-{3,}:?$/.test(cell))
  )
    throw new Error("Invalid Markdown table separator.");
  return checkWidth({
    columns: columns(header),
    rows: lines.slice(2).map((line) => markdownCells(line)),
  });
}
function splitSqlList(text: string): string[] {
  const items: string[] = [];
  let value = "";
  let quote = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "'") {
      value += char;
      if (quote && text[index + 1] === "'") value += text[++index];
      else quote = !quote;
    } else if (char === "," && !quote) {
      items.push(value.trim());
      value = "";
    } else value += char;
  }
  if (quote) throw new Error("Unclosed SQL string literal.");
  items.push(value.trim());
  return items;
}
function sqlRowGroups(text: string): string[] {
  const groups: string[] = [];
  let index = 0;
  while (index < text.length) {
    while (index < text.length && /[\s,]/u.test(text[index]!)) index += 1;
    if (index >= text.length) break;
    if (text[index] !== "(") throw new Error("Invalid INSERT values.");
    index += 1;
    const start = index;
    let quote = false;
    while (index < text.length) {
      const char = text[index]!;
      if (char === "'") {
        if (quote && text[index + 1] === "'") {
          index += 2;
          continue;
        }
        quote = !quote;
        index += 1;
        continue;
      }
      if (!quote && char === ")") break;
      index += 1;
    }
    if (quote) throw new Error("Unclosed SQL string literal.");
    if (index >= text.length || text[index] !== ")")
      throw new Error("Invalid INSERT values.");
    groups.push(text.slice(start, index));
    index += 1;
  }
  return groups;
}

function sqlCell(token: string): TabularCell {
  if (/^null$/i.test(token)) return null;
  if (/^(true|false)$/i.test(token)) return /^true$/i.test(token);
  if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(token)) return Number(token);
  if (token.startsWith("'") && token.endsWith("'"))
    return token.slice(1, -1).replace(/''/g, "'");
  throw new Error(`Unsupported SQL value: ${token}`);
}
function parseSql(text: string): TabularDataset {
  if (!/^\s*insert\s+into\b/i.test(text))
    throw new Error("Only INSERT INTO ... VALUES statements are supported.");
  const match =
    /^\s*insert\s+into\s+(?:["`[]?[^\s("`\]]+["`\]]?)\s*\(([^)]+)\)\s*values\s*([\s\S]+?)\s*;?\s*$/i.exec(
      text,
    );
  if (!match) throw new Error("Invalid INSERT statement.");
  const names = splitSqlList(match[1]).map((name) =>
    name.trim().replace(/^["`[]|["`\]]$/g, ""),
  );
  const groups = sqlRowGroups(match[2]);
  if (!groups.length) throw new Error("INSERT contains no rows.");
  return checkWidth({
    columns: columns(names),
    rows: groups.map((group) => splitSqlList(group).map(sqlCell)),
  });
}

export async function parseTabular(
  input: string | Uint8Array,
  format: TabularFormat,
  options: {
    hasHeader?: boolean;
    sheetName?: string;
    preserveSourceNames?: boolean;
  } = {},
): Promise<{
  dataset: TabularDataset;
  sheetNames?: string[];
  warnings?: ToolWarning[];
}> {
  const size =
    typeof input === "string"
      ? new TextEncoder().encode(input).byteLength
      : input.byteLength;
  if (size > MAX_INPUT_BYTES)
    throw new Error("Input exceeds the 50 MiB limit.");
  if (format === "xlsx") {
    if (typeof input === "string")
      throw new Error("XLSX input must be a file.");
    const ExcelJS = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(input as unknown as ArrayBuffer);
    const sheetNames = workbook.worksheets.map((sheet) => sheet.name);
    const sheet = options.sheetName
      ? workbook.getWorksheet(options.sheetName)
      : workbook.worksheets[0];
    if (!sheet) throw new Error("Workbook contains no worksheets.");
    const rows: TabularCell[][] = [];
    let formulaCount = 0;
    sheet.eachRow({ includeEmpty: true }, (row) => {
      rows.push(
        Array.from({ length: sheet.columnCount }, (_, index) => {
          const cell = row.getCell(index + 1);
          const value = cell.value;
          if (value && typeof value === "object" && "formula" in value) {
            formulaCount += 1;
            return asCell(value.result ?? null);
          }
          return asCell(value);
        }),
      );
    });
    if (!rows.length) throw new Error("Worksheet is empty.");
    const header = rows.shift()!.map((value) => String(value ?? ""));
    const warnings: ToolWarning[] = formulaCount
      ? [
          {
            code: "XLSX_FORMULA_CACHE",
            message: `${formulaCount} formula cell${formulaCount === 1 ? "" : "s"} used cached values; formulas were not preserved.`,
          },
        ]
      : [];
    return {
      dataset: checkWidth({ name: sheet.name, columns: columns(header), rows }),
      sheetNames,
      warnings,
    };
  }
  if (typeof input !== "string") input = new TextDecoder().decode(input);
  const dataset =
    format === "csv"
      ? parseDelimitedText(
          input,
          ",",
          options.hasHeader ?? true,
          options.preserveSourceNames,
        )
      : format === "tsv"
        ? parseDelimitedText(
            input,
            "\t",
            options.hasHeader ?? true,
            options.preserveSourceNames,
          )
        : format === "json"
          ? parseJson(input, options.preserveSourceNames)
          : format === "markdown"
            ? parseMarkdown(input)
            : parseSql(input);
  return { dataset };
}

function textCell(value: TabularCell) {
  return value === null ? "" : String(value);
}
function markdownCell(value: TabularCell) {
  return textCell(value)
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, "<br>");
}
function sqlIdentifier(value: string, quote: "double" | "backtick") {
  const marker = quote === "double" ? '"' : "`";
  return `${marker}${value.replaceAll(marker, marker + marker)}${marker}`;
}
function sqlValue(value: TabularCell) {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return `'${value.replace(/'/g, "''")}'`;
}

export async function exportTabular(
  dataset: TabularDataset,
  format: TabularFormat,
  options: {
    tableName?: string;
    quote?: "double" | "backtick";
    sheets?: TabularDataset[];
  } = {},
): Promise<TabularArtifact> {
  checkWidth(dataset);
  const names = dataset.columns.map((column) => column.name);
  if (format === "xlsx") {
    const ExcelJS = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    const usedNames = new Set<string>();
    for (const [index, part] of (options.sheets ?? [dataset]).entries()) {
      const sheet = workbook.addWorksheet(
        uniqueSanitizedName(
          part.name ?? (index ? `Data ${index + 1}` : "Data"),
          31,
          usedNames,
        ),
      );
      sheet.addRow(part.columns.map((column) => column.name));
      part.rows.forEach((row) => sheet.addRow(row));
    }
    const buffer = await workbook.xlsx.writeBuffer();
    return {
      bytes: new Uint8Array(buffer),
      fileName: "table.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
  }
  let text: string;
  if (format === "json")
    text = `${JSON.stringify(
      dataset.rows.map((row) =>
        Object.fromEntries(
          names.map((name, index) => [name, row[index] ?? null]),
        ),
      ),
      null,
      2,
    )}\n`;
  else if (format === "markdown")
    text = `${[`| ${names.map(markdownCell).join(" | ")} |`, `| ${names.map(() => "---").join(" | ")} |`, ...dataset.rows.map((row) => `| ${row.map(markdownCell).join(" | ")} |`)].join("\n")}\n`;
  else if (format === "sql") {
    const quote = options.quote ?? "double";
    const table = sqlIdentifier(options.tableName?.trim() || "data", quote);
    const identifiers = names
      .map((name) => sqlIdentifier(name, quote))
      .join(", ");
    text = `INSERT INTO ${table} (${identifiers}) VALUES\n${dataset.rows.map((row) => `  (${row.map(sqlValue).join(", ")})`).join(",\n")};\n`;
  } else
    text = `${unparse(
      { fields: names, data: dataset.rows },
      {
        delimiter: format === "csv" ? "," : "\t",
        newline: "\n",
        escapeFormulae: true,
      },
    )
      .replace(/\r\n?/g, "\n")
      .replace(/\n+$/, "")}\n`;
  const metadata =
    format === "csv"
      ? ["csv", "text/csv"]
      : format === "tsv"
        ? ["tsv", "text/tab-separated-values"]
        : format === "json"
          ? ["json", "application/json"]
          : format === "markdown"
            ? ["md", "text/markdown"]
            : ["sql", "application/sql"];
  return { text, fileName: `table.${metadata[0]}`, mimeType: metadata[1] };
}

export function convertColumn(
  dataset: TabularDataset,
  columnIndex: number,
  type: TabularColumnType,
  name?: string,
): TabularDataset {
  if (!dataset.columns[columnIndex]) throw new Error("Column does not exist.");
  const convert = (value: TabularCell, row: number): TabularCell => {
    if (value === null) return null;
    const raw = String(value);
    try {
      if (type === "string" || type === "date") {
        if (type === "date" && Number.isNaN(Date.parse(raw))) throw new Error();
        return type === "date" ? new Date(raw).toISOString() : raw;
      }
      if (type === "integer") {
        if (!raw.trim()) return null;
        const number = Number(raw);
        if (!Number.isInteger(number)) throw new Error();
        return number;
      }
      if (type === "number") {
        if (!raw.trim()) return null;
        const number = Number(raw);
        if (!Number.isFinite(number)) throw new Error();
        return number;
      }
      if (type === "boolean") {
        if (/^(true|1|yes)$/i.test(raw)) return true;
        if (/^(false|0|no)$/i.test(raw)) return false;
        throw new Error();
      }
      return value;
    } catch {
      throw new Error(`Row ${row + 1} cannot be converted to ${type}.`);
    }
  };
  return {
    ...dataset,
    columns: dataset.columns.map((column, index) =>
      index === columnIndex
        ? { ...column, type, name: name?.trim() || column.name }
        : column,
    ),
    rows: dataset.rows.map((row, index) =>
      row.map((value, cellIndex) =>
        cellIndex === columnIndex ? convert(value, index) : value,
      ),
    ),
  };
}
export function removeColumn(dataset: TabularDataset, columnIndex: number) {
  if (dataset.columns.length <= 1)
    throw new Error("A table must retain at least one column.");
  return {
    ...dataset,
    columns: dataset.columns.filter((_, index) => index !== columnIndex),
    rows: dataset.rows.map((row) =>
      row.filter((_, index) => index !== columnIndex),
    ),
  };
}
export function moveColumn(dataset: TabularDataset, from: number, to: number) {
  if (!dataset.columns[from] || to < 0 || to >= dataset.columns.length)
    return dataset;
  const order = dataset.columns.map((_, index) => index);
  order.splice(to, 0, order.splice(from, 1)[0]);
  return {
    ...dataset,
    columns: order.map((index) => dataset.columns[index]),
    rows: dataset.rows.map((row) => order.map((index) => row[index])),
  };
}
export function deduplicateBy(
  dataset: TabularDataset,
  columnIndexes: number[],
) {
  const indexes = columnIndexes.length
    ? columnIndexes
    : dataset.columns.map((_, index) => index);
  const seen = new Set<string>();
  return {
    ...dataset,
    rows: dataset.rows.filter((row) => {
      const key = JSON.stringify(indexes.map((index) => row[index]));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  };
}
export function appendDatasets(
  left: TabularDataset,
  right: TabularDataset,
): TabularDataset {
  const names = [
    ...new Set(
      [...left.columns, ...right.columns].map((column) => column.name),
    ),
  ];
  const map = (dataset: TabularDataset, row: TabularCell[]) =>
    names.map((name) => {
      const index = dataset.columns.findIndex((column) => column.name === name);
      return index < 0 ? null : (row[index] ?? null);
    });
  return checkWidth({
    columns: columns(names),
    rows: [
      ...left.rows.map((row) => map(left, row)),
      ...right.rows.map((row) => map(right, row)),
    ],
  });
}
export function joinDatasets(
  left: TabularDataset,
  right: TabularDataset,
  leftKey: number,
  rightKey: number,
  type: JoinType,
): TabularDataset {
  if (!left.columns[leftKey] || !right.columns[rightKey])
    throw new Error("Join key does not exist.");
  const rightNames = right.columns.map((column) =>
    left.columns.some((item) => item.name === column.name)
      ? `right_${column.name}`
      : column.name,
  );
  const outputColumns = columns([
    ...left.columns.map((column) => column.name),
    ...rightNames,
  ]);
  const matched = new Set<number>();
  const rows: TabularCell[][] = [];
  left.rows.forEach((leftRow) => {
    const key = leftRow[leftKey];
    const matches =
      key === null
        ? []
        : right.rows
            .map((row, index) => ({ row, index }))
            .filter((item) => item.row[rightKey] === key);
    if (matches.length)
      matches.forEach((item) => {
        matched.add(item.index);
        rows.push([...leftRow, ...item.row]);
      });
    else if (type !== "inner")
      rows.push([...leftRow, ...right.columns.map(() => null)]);
  });
  if (type === "full")
    right.rows.forEach((row, index) => {
      if (!matched.has(index))
        rows.push([...left.columns.map(() => null), ...row]);
    });
  return checkWidth({ columns: outputColumns, rows });
}
export function splitDataset(
  dataset: TabularDataset,
  options: { rowCount?: number; columnIndex?: number },
): TabularDataset[] {
  let parts: TabularDataset[];
  if (options.columnIndex !== undefined) {
    const groups = new Map<string, TabularCell[][]>();
    dataset.rows.forEach((row) => {
      const key = textCell(row[options.columnIndex!] ?? null) || "empty";
      groups.set(key, [...(groups.get(key) ?? []), row]);
    });
    parts = [...groups].map(([name, rows]) => ({ ...dataset, name, rows }));
  } else {
    const size = Math.max(1, options.rowCount ?? 1000);
    parts = Array.from(
      { length: Math.ceil(dataset.rows.length / size) },
      (_, index) => ({
        ...dataset,
        name: `part-${index + 1}`,
        rows: dataset.rows.slice(index * size, (index + 1) * size),
      }),
    );
  }
  if (parts.length > MAX_SPLIT_PARTS)
    throw new Error("Split exceeds the 500 part limit.");
  return parts;
}
export async function packageParts(
  parts: TabularDataset[],
  format: Exclude<TabularFormat, "xlsx">,
): Promise<TabularArtifact> {
  const files: Record<string, Uint8Array> = {};
  const usedNames = new Set<string>();
  for (const [index, part] of parts.entries()) {
    const artifact = await exportTabular(part, format);
    const extension = artifact.fileName.split(".").pop() ?? "txt";
    const name = uniqueSanitizedName(
      part.name ?? `part-${index + 1}`,
      80 - extension.length - 1,
      usedNames,
    );
    files[`${name}.${extension}`] = strToU8(artifact.text ?? "");
  }
  return {
    bytes: zipSync(files),
    fileName: "table-parts.zip",
    mimeType: "application/zip",
  };
}
function sanitizeName(value: string, limit: number) {
  return (
    value
      .replace(/[\\/:*?"<>|]/g, "_")
      .replaceAll("[", "_")
      .replaceAll("]", "_")
      .trim()
      .slice(0, limit) || "data"
  );
}

function uniqueSanitizedName(value: string, limit: number, used: Set<string>) {
  const base = sanitizeName(value, limit);
  let name = base;
  let index = 2;
  while (used.has(name)) {
    const suffix = `-${index++}`;
    name = `${base.slice(0, Math.max(1, limit - suffix.length))}${suffix}`;
  }
  used.add(name);
  return name;
}

export async function executeTabularTask(
  task: TabularTask,
): Promise<ToolExecutionResult<TabularTaskOutput>> {
  try {
    if (task.kind === "data-to-sql") {
      const inputBytes = new TextEncoder().encode(
        task.request.source,
      ).byteLength;
      if (inputBytes > maximumDataToSqlInputBytes)
        return {
          ok: false,
          error: {
            code: "LIMIT_EXCEEDED",
            message: "Input exceeds the 1 MiB limit.",
            path: "source",
          },
        };
      if (!task.request.source)
        return {
          ok: false,
          error: {
            code: "EMPTY_INPUT",
            message: "Enter CSV, TSV, or JSON data.",
            path: "source",
          },
        };
      const parsed = await parseTabular(
        task.request.source,
        task.request.inputFormat,
        {
          hasHeader: task.request.hasHeader,
          preserveSourceNames: true,
        },
      );
      if (
        (task.request.inputFormat === "csv" ||
          task.request.inputFormat === "tsv") &&
        !task.request.hasHeader
      ) {
        parsed.dataset.columns = parsed.dataset.columns.map(
          (column, index) => ({
            ...column,
            name: `column_${index + 1}`,
          }),
        );
      } else if (task.request.inputFormat === "json") {
        const root = JSON.parse(task.request.source) as unknown[];
        if (Array.isArray(root[0]))
          parsed.dataset.columns = parsed.dataset.columns.map(
            (column, index) => ({
              ...column,
              name: `column_${index + 1}`,
            }),
          );
      }
      const result = generateDataSqlFromDataset(task.request, parsed.dataset);
      return result.ok
        ? { ok: true, value: { kind: "generated-sql", result: result.value } }
        : result;
    }
    if (task.kind === "parse") {
      const result = await parseTabular(task.input, task.format, task.options);
      return { ok: true, value: { kind: "parsed", ...result } };
    }
    if (task.kind === "export")
      return {
        ok: true,
        value: {
          kind: "artifact",
          artifact: await exportTabular(task.dataset, task.format),
        },
      };
    if (task.kind === "convert-column")
      return {
        ok: true,
        value: {
          kind: "dataset",
          dataset: convertColumn(
            task.dataset,
            task.columnIndex,
            task.columnType,
            task.name,
          ),
        },
      };
    if (task.kind === "remove-column")
      return {
        ok: true,
        value: {
          kind: "dataset",
          dataset: removeColumn(task.dataset, task.columnIndex),
        },
      };
    if (task.kind === "move-column")
      return {
        ok: true,
        value: {
          kind: "dataset",
          dataset: moveColumn(task.dataset, task.from, task.to),
        },
      };
    if (task.kind === "deduplicate")
      return {
        ok: true,
        value: {
          kind: "dataset",
          dataset: deduplicateBy(task.dataset, task.columnIndexes),
        },
      };
    if (task.kind === "append")
      return {
        ok: true,
        value: {
          kind: "dataset",
          dataset: appendDatasets(task.left, task.right),
        },
      };
    if (task.kind === "join")
      return {
        ok: true,
        value: {
          kind: "dataset",
          dataset: joinDatasets(
            task.left,
            task.right,
            task.leftKey,
            task.rightKey,
            task.joinType,
          ),
        },
      };
    const parts = splitDataset(task.dataset, task.options);
    const artifact =
      task.format === "xlsx"
        ? await exportTabular(task.dataset, "xlsx", { sheets: parts })
        : await packageParts(parts, task.format);
    return { ok: true, value: { kind: "artifact", artifact } };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message:
          error instanceof Error ? error.message : "Table operation failed.",
      },
    };
  }
}
