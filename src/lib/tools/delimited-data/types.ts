export type DelimitedFormat = "csv" | "tsv";
export type DelimitedExportFormat = DelimitedFormat | "json" | "markdown";
export type DelimitedSortDirection = "asc" | "desc";

export interface DelimitedDataset {
  columns: string[];
  rows: string[][];
  hasHeader: boolean;
}

export interface DelimitedParseOptions {
  format: DelimitedFormat;
  hasHeader: boolean;
}

export interface DelimitedSort {
  columnIndex: number;
  direction: DelimitedSortDirection;
}

export interface DelimitedTransformOptions {
  query: string;
  deduplicate: boolean;
  sort?: DelimitedSort;
}

export interface DelimitedExportOutput {
  text: string;
  format: DelimitedExportFormat;
  fileName: string;
  mimeType: string;
}

export type DelimitedWorkerInput =
  | ({
      kind: "parse";
      text: string;
    } & DelimitedParseOptions)
  | {
      kind: "transform";
      dataset: DelimitedDataset;
      options: DelimitedTransformOptions;
    }
  | {
      kind: "export";
      dataset: DelimitedDataset;
      targetFormat: DelimitedExportFormat;
    };

export type DelimitedWorkerOutput =
  | { kind: "dataset"; dataset: DelimitedDataset }
  | { kind: "export"; output: DelimitedExportOutput };
