export const hexPageBytes = 256;
export const hexRowBytes = 16;

export type HexPageDiagnosticCode = "EMPTY_FILE";

export interface HexPageDiagnostic {
  code: HexPageDiagnosticCode;
  severity: "info";
  path: "file";
}

export interface HexPageRow {
  offset: number;
  address: string;
  hexBytes: string[];
  hexText: string;
  ascii: string;
}

export interface HexPageMetadata {
  fileSize: number;
  offset: number;
  readBytes: number;
  pageSize: typeof hexPageBytes;
  addressWidth: number;
  hasPrevious: boolean;
  hasNext: boolean;
  previousOffset: number | null;
  nextOffset: number | null;
  lastOffset: number;
}

export interface HexPageResult {
  page: HexPageMetadata;
  rows: HexPageRow[];
  pageText: string;
  diagnostics: HexPageDiagnostic[];
}

export interface HexPageInput {
  fileSize: number;
  offset: number;
  bytes: Uint8Array;
}

export interface HexPageWorkerRequest {
  task: "hex-page";
  file: File;
  offset: number;
}
