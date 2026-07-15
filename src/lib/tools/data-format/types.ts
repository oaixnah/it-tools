import type { ToolWarning } from "@/lib/tools/types";

export type DataFormat =
  "json" | "yaml" | "xml" | "toml" | "ini" | "properties" | "csv" | "tsv";

export type StructuredDataFormat = Exclude<DataFormat, "csv" | "tsv">;

export const structuredDataFormats: readonly StructuredDataFormat[] = [
  "json",
  "yaml",
  "xml",
  "toml",
  "ini",
  "properties",
];

export function isStructuredDataFormat(
  format: DataFormat,
): format is StructuredDataFormat {
  return (structuredDataFormats as readonly DataFormat[]).includes(format);
}

export type DataOperation =
  | "format"
  | "minify"
  | "validate"
  | "convert"
  | "sort"
  | "repair"
  | "inspect"
  | "query"
  | "escape"
  | "unescape";

export interface DataTransformInput {
  text: string;
  sourceFormat: DataFormat;
  operation: DataOperation;
  targetFormat?: DataFormat;
  queryExpression?: string;
}

export interface DataTransformOutput {
  text?: string;
  format: DataFormat;
  fileName: string;
  mimeType: string;
  jsonValue?: JsonValue;
  warnings?: ToolWarning[];
}

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
