import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  measureProjectConfigOutput,
  projectConfigFailure,
  type GeneratedProjectConfig,
} from "./types";

export const editorConfigOverrideIds = [
  "markdown",
  "makefile",
  "yaml",
  "json",
  "python",
  "go",
] as const;
export type EditorConfigOverrideId = (typeof editorConfigOverrideIds)[number];
export type EditorConfigCharset =
  "utf-8" | "utf-8-bom" | "latin1" | "utf-16be" | "utf-16le";
export type EditorConfigEndOfLine = "lf" | "crlf" | "cr";
export type EditorConfigIndentStyle = "space" | "tab";
export type EditorConfigIndentSize = 2 | 4 | 8;

export interface EditorConfigRequest {
  version: 1;
  root: boolean;
  charset: EditorConfigCharset;
  endOfLine: EditorConfigEndOfLine;
  insertFinalNewline: boolean;
  trimTrailingWhitespace: boolean;
  indentStyle: EditorConfigIndentStyle;
  indentSize: EditorConfigIndentSize;
  overrides: EditorConfigOverrideId[];
}

export interface GeneratedEditorConfig extends GeneratedProjectConfig {
  kind: "editorconfig";
  fileName: ".editorconfig";
  overrideCount: number;
}

const charsets: readonly EditorConfigCharset[] = [
  "utf-8",
  "utf-8-bom",
  "latin1",
  "utf-16be",
  "utf-16le",
];
const endOfLines: readonly EditorConfigEndOfLine[] = ["lf", "crlf", "cr"];
const indentStyles: readonly EditorConfigIndentStyle[] = ["space", "tab"];
const indentSizes: readonly EditorConfigIndentSize[] = [2, 4, 8];
const overrideSections: Record<EditorConfigOverrideId, readonly string[]> = {
  markdown: ["[*.md]", "trim_trailing_whitespace = false"],
  makefile: ["[Makefile]", "indent_style = tab", "indent_size = tab"],
  yaml: ["[*.{yml,yaml}]", "indent_style = space", "indent_size = 2"],
  json: ["[*.json]", "indent_style = space", "indent_size = 2"],
  python: ["[*.py]", "indent_style = space", "indent_size = 4"],
  go: ["[*.go]", "indent_style = tab", "indent_size = tab"],
};

export function generateEditorConfig(
  request: EditorConfigRequest,
): ToolExecutionResult<GeneratedEditorConfig> {
  if (!request || request.version !== 1)
    return projectConfigFailure(
      "INVALID_INPUT",
      "Use EditorConfig request version 1.",
      "version",
    );
  if (typeof request.root !== "boolean")
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose whether this is the root EditorConfig.",
      "root",
    );
  if (!charsets.includes(request.charset))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a supported charset.",
      "charset",
    );
  if (!endOfLines.includes(request.endOfLine))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a supported end-of-line style.",
      "endOfLine",
    );
  if (typeof request.insertFinalNewline !== "boolean")
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a final-newline policy.",
      "insertFinalNewline",
    );
  if (typeof request.trimTrailingWhitespace !== "boolean")
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a trailing-whitespace policy.",
      "trimTrailingWhitespace",
    );
  if (!indentStyles.includes(request.indentStyle))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a supported indentation style.",
      "indentStyle",
    );
  if (!indentSizes.includes(request.indentSize))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose an indentation size of 2, 4, or 8.",
      "indentSize",
    );
  if (!Array.isArray(request.overrides))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose valid file overrides.",
      "overrides",
    );
  const requested = new Set<EditorConfigOverrideId>();
  for (const [index, override] of request.overrides.entries()) {
    if (!editorConfigOverrideIds.includes(override))
      return projectConfigFailure(
        "INVALID_INPUT",
        "Choose a supported file override.",
        `overrides.${index}`,
      );
    requested.add(override);
  }
  const lines = [
    `root = ${request.root}`,
    "",
    "[*]",
    `charset = ${request.charset}`,
    `end_of_line = ${request.endOfLine}`,
    `insert_final_newline = ${request.insertFinalNewline}`,
    `trim_trailing_whitespace = ${request.trimTrailingWhitespace}`,
    `indent_style = ${request.indentStyle}`,
    `indent_size = ${request.indentStyle === "tab" ? "tab" : request.indentSize}`,
  ];
  if (request.indentStyle === "tab")
    lines.push(`tab_width = ${request.indentSize}`);
  for (const override of editorConfigOverrideIds) {
    if (!requested.has(override)) continue;
    lines.push("", ...overrideSections[override]);
  }
  const content = `${lines.join("\n")}\n`;
  const measurement = measureProjectConfigOutput(
    content,
    "The generated .editorconfig exceeds 256 KiB.",
    lines.length,
  );
  if (!measurement.ok) return measurement;
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      kind: "editorconfig",
      content,
      fileName: ".editorconfig",
      ...measurement.value,
      overrideCount: requested.size,
    },
  };
}
