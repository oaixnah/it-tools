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

export interface PdfOrganizeWorkerRequest {
  task: "organize";
  file: File;
  instructions: string;
}

export interface PdfMetadataInspectWorkerRequest {
  task: "inspect-metadata";
  file: File;
}

export interface PdfMetadataRemoveWorkerRequest {
  task: "remove-metadata";
  file: File;
}

export const pdfTextWatermarkFontSizes = [24, 48, 72, 96] as const;
export const pdfTextWatermarkOpacities = [0.1, 0.2, 0.3, 0.5] as const;
export const pdfTextWatermarkRotations = [-45, 0, 45] as const;
export const maximumPdfWatermarkTextCharacters = 120;

export type PdfTextWatermarkFontSize =
  (typeof pdfTextWatermarkFontSizes)[number];
export type PdfTextWatermarkOpacity =
  (typeof pdfTextWatermarkOpacities)[number];
export type PdfTextWatermarkRotation =
  (typeof pdfTextWatermarkRotations)[number];

export interface PdfTextWatermarkWorkerRequest {
  task: "watermark-text";
  file: File;
  text: string;
  fontSize: PdfTextWatermarkFontSize;
  opacity: PdfTextWatermarkOpacity;
  color: string;
  rotation: PdfTextWatermarkRotation;
}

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

export interface PdfOrganizedPage {
  sourcePage: number;
  rotation: 0 | 90 | 180 | 270;
  outputRotation: 0 | 90 | 180 | 270;
}

export interface PdfOrganizeResult {
  schemaVersion: 1;
  blob: Blob;
  sourcePageCount: number;
  outputPageCount: number;
  pages: PdfOrganizedPage[];
  outputBytes: number;
  fileName: "organized-pages.pdf";
}

export interface PdfMetadataReport {
  schemaVersion: 1;
  pageCount: number;
  title: string | null;
  author: string | null;
  subject: string | null;
  keywords: string | null;
  creator: string | null;
  producer: string | null;
  creationDate: string | null;
  modificationDate: string | null;
  hasXmpMetadata: boolean;
}

export interface PdfMetadataInspectResult {
  schemaVersion: 1;
  report: PdfMetadataReport;
  reportJson: string;
  inputBytes: number;
  outputBytes: number;
  fileName: "pdf-metadata-report.json";
}

export interface PdfMetadataRemoveResult {
  schemaVersion: 1;
  blob: Blob;
  pageCount: number;
  removedInfo: boolean;
  removedXmpMetadata: boolean;
  outputBytes: number;
  fileName: "metadata-cleared.pdf";
}

export interface PdfTextWatermarkResult {
  schemaVersion: 1;
  blob: Blob;
  pageCount: number;
  outputBytes: number;
  fileName: "watermarked.pdf";
}

export type PdfPagesResult =
  | PdfMergeResult
  | PdfExtractResult
  | PdfOrganizeResult
  | PdfMetadataInspectResult
  | PdfMetadataRemoveResult
  | PdfTextWatermarkResult;

export type PdfPagesWorkerRequest =
  | PdfMergeWorkerRequest
  | PdfExtractWorkerRequest
  | PdfOrganizeWorkerRequest
  | PdfMetadataInspectWorkerRequest
  | PdfMetadataRemoveWorkerRequest
  | PdfTextWatermarkWorkerRequest;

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

export interface PdfOrganizeRuntimeResult {
  bytes: Uint8Array;
  sourcePageCount: number;
  pages: PdfOrganizedPage[];
}

export interface PdfOrganizeRuntime {
  organize(
    source: Uint8Array,
    instructions: string,
    maximumPages: number,
  ): Promise<PdfOrganizeRuntimeResult>;
}

export interface PdfMetadataInspectRuntime {
  inspect(source: Uint8Array): Promise<PdfMetadataReport>;
}

export interface PdfMetadataRemoveRuntimeResult {
  bytes: Uint8Array;
  pageCount: number;
  removedInfo: boolean;
  removedXmpMetadata: boolean;
}

export interface PdfMetadataRemoveRuntime {
  remove(source: Uint8Array): Promise<PdfMetadataRemoveRuntimeResult>;
}

export interface PdfTextWatermarkOptions {
  text: string;
  fontSize: PdfTextWatermarkFontSize;
  opacity: PdfTextWatermarkOpacity;
  color: string;
  rotation: PdfTextWatermarkRotation;
}

export interface PdfTextWatermarkRuntimeResult {
  bytes: Uint8Array;
  pageCount: number;
}

export interface PdfTextWatermarkRuntime {
  watermark(
    source: Uint8Array,
    options: PdfTextWatermarkOptions,
  ): Promise<PdfTextWatermarkRuntimeResult>;
}
