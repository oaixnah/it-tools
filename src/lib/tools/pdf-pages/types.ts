export const maximumPdfFileBytes = 25 * 1024 * 1024;
export const maximumPdfTotalInputBytes = 75 * 1024 * 1024;
export const maximumPdfOutputBytes = 100 * 1024 * 1024;
export const maximumPdfFiles = 20;
export const maximumPdfPages = 2_000;
export const pdfPagesWorkerTimeoutMs = 60_000;
export const pdfPagesWorkerUrl = "/workers/pdf-pages.worker.js";

export interface PdfMergeWorkerRequest {
  task: "merge";
  files: File[];
}

export interface PdfExtractWorkerRequest {
  task: "extract";
  file: File;
  selection: string;
}

export type PdfPagesWorkerRequest =
  PdfMergeWorkerRequest | PdfExtractWorkerRequest;

export interface PdfMergeResult {
  schemaVersion: 1;
  blob: Blob;
  sourceFileCount: number;
  pageCount: number;
  outputBytes: number;
  fileName: "merged.pdf";
}

export interface PdfExtractResult {
  schemaVersion: 1;
  blob: Blob;
  sourcePageCount: number;
  extractedPageCount: number;
  selectedPages: number[];
  outputBytes: number;
  fileName: "extracted-pages.pdf";
}

export type PdfPagesResult = PdfMergeResult | PdfExtractResult;

export interface PdfMergeRuntimeResult {
  bytes: Uint8Array;
  pageCounts: number[];
}

export interface PdfMergeRuntime {
  merge(
    sources: readonly Uint8Array[],
    maximumPages: number,
  ): Promise<PdfMergeRuntimeResult>;
}

export interface PdfExtractRuntimeResult {
  bytes: Uint8Array;
  sourcePageCount: number;
  selectedPages: number[];
}

export interface PdfExtractRuntime {
  extract(
    source: Uint8Array,
    selection: string,
    maximumPages: number,
  ): Promise<PdfExtractRuntimeResult>;
}
