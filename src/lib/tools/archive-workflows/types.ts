export const maximumArchiveCreationFiles = 100;
export const maximumArchiveCreationFileBytes = 25 * 1024 * 1024;
export const maximumArchiveCreationInputBytes = 100 * 1024 * 1024;
export const maximumArchiveCreationOutputBytes = 100 * 1024 * 1024;
export const maximumArchivePathBytes = 1024;
export const archiveWorkflowWorkerTimeoutMs = 60_000;
export const archiveWorkflowWorkerUrl = "/workers/file-inspection.worker.js";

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
