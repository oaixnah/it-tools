import { fileInspectionWorkerUrl } from "../file-inspection/types";

export const maximumArchiveCreationFiles = 100;
export const maximumArchiveCreationFileBytes = 25 * 1024 * 1024;
export const maximumArchiveCreationInputBytes = 100 * 1024 * 1024;
export const maximumArchiveCreationOutputBytes = 100 * 1024 * 1024;
export const maximumArchivePathBytes = 1024;
export const maximumArchiveExtractionInputBytes = 100 * 1024 * 1024;
export const maximumArchiveExtractionOutputBytes = 50 * 1024 * 1024;
export const maximumArchiveExpandedBytes = 100 * 1024 * 1024;
export const maximumArchiveExtractionEntries = 10_000;
export const archiveWorkflowWorkerTimeoutMs = 60_000;
export const archiveWorkflowWorkerUrl = fileInspectionWorkerUrl;

export type ArchiveCreationFormat = "zip" | "tar" | "tar-gzip";

export interface ArchiveCreationSource {
  path: string;
  file: File;
}

export interface ArchiveCreationRequest {
  task: "archive-create";
  format: ArchiveCreationFormat;
  files: ArchiveCreationSource[];
}

export interface CreatedArchiveEntry {
  path: string;
  bytes: number;
}

export interface CreatedArchive {
  schemaVersion: 1;
  format: ArchiveCreationFormat;
  blob: Blob;
  fileName: "archive.zip" | "archive.tar" | "archive.tar.gz";
  mimeType: "application/zip" | "application/x-tar" | "application/gzip";
  entryCount: number;
  inputBytes: number;
  outputBytes: number;
  entries: CreatedArchiveEntry[];
}

export type ArchiveExtractionFormat = "zip" | "tar" | "gzip" | "tar-gzip";

export type ArchiveExtractionRequest =
  | {
      task: "archive-extract";
      action: "list";
      file: File;
    }
  | {
      task: "archive-extract";
      action: "extract";
      file: File;
      entryIndex: number;
    };

export interface ArchiveExtractionEntry {
  index: number;
  path: string | null;
  bytes: number;
}

export interface ArchiveExtractionListing {
  schemaVersion: 1;
  kind: "listing";
  format: ArchiveExtractionFormat;
  archiveBytes: number;
  entryCount: number;
  entries: ArchiveExtractionEntry[];
}

export interface ExtractedArchiveEntry {
  schemaVersion: 1;
  kind: "extracted";
  format: ArchiveExtractionFormat;
  entryIndex: number;
  sourcePath: string | null;
  blob: Blob;
  fileName: "extracted-entry.bin";
  mimeType: "application/octet-stream";
  archiveBytes: number;
  outputBytes: number;
}

export type ArchiveExtractionResult =
  ArchiveExtractionListing | ExtractedArchiveEntry;
