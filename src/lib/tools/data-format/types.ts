export type DataFormat =
  "json" | "yaml" | "xml" | "toml" | "ini" | "properties" | "csv" | "tsv";

export type DataOperation =
  "format" | "minify" | "validate" | "convert" | "sort" | "repair";

export interface DataTransformInput {
  text: string;
  sourceFormat: DataFormat;
  operation: DataOperation;
  targetFormat?: DataFormat;
}

export interface DataTransformOutput {
  text?: string;
  format: DataFormat;
  fileName: string;
  mimeType: string;
}

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
