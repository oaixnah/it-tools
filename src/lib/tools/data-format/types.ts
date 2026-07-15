export type DataFormat =
  "json" | "yaml" | "xml" | "toml" | "ini" | "properties" | "csv" | "tsv";

export type DataOperation =
  | "format"
  | "minify"
  | "validate"
  | "convert"
  | "sort"
  | "repair"
  | "inspect"
  | "query";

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
}

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
