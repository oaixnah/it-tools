export const maximumArchiveEntries = 10_000;
export const maximumArchiveMetadataBytes = 8 * 1024 * 1024;

export type ArchiveFormat = "zip" | "tar" | "gzip" | "unknown";
export type ArchiveEntryKind =
  "file" | "directory" | "symlink" | "metadata" | "unknown";

export type ArchiveDiagnosticCode =
  | "EMPTY_FILE"
  | "UNSUPPORTED_FORMAT"
  | "TRUNCATED_ARCHIVE"
  | "CORRUPT_STRUCTURE"
  | "ENCRYPTED_ENTRY"
  | "RESOURCE_LIMIT"
  | "UNSUPPORTED_ZIP64"
  | "UNSUPPORTED_MULTIDISK"
  | "NAME_ENCODING_FALLBACK";

export interface ArchiveDiagnostic {
  code: ArchiveDiagnosticCode;
  severity: "info" | "warning";
  path: "file" | "format" | "entries" | "metadata";
  entryIndex?: number;
}

export interface ArchiveEntry {
  index: number;
  path: string | null;
  kind: ArchiveEntryKind;
  compressedSize: number | null;
  uncompressedSize: number | null;
  modifiedAt: string | null;
  method: string | null;
  encrypted: boolean;
}

export interface ArchiveInspectionReport {
  version: 1;
  format: ArchiveFormat;
  fileSize: number;
  inspectedBytes: number;
  declaredEntryCount: number | null;
  listedEntryCount: number;
  encryptedEntryCount: number;
  entriesTruncated: boolean;
  entries: ArchiveEntry[];
  diagnostics: ArchiveDiagnostic[];
}

export interface ArchiveInspectionResult {
  report: ArchiveInspectionReport;
  reportJson: string;
}

export interface ArchiveWorkerRequest {
  task: "archive";
  file: File;
}
