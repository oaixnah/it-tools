export const maximumFileSliceBytes = 1024 * 1024;
export const maximumMagicBytes = 64 * 1024;
export const fileInspectionWorkerTimeoutMs = 30_000;
export const fileInspectionWorkerUrl = "/workers/file-inspection.worker.js";

export type FileTypeId =
  | "png"
  | "jpeg"
  | "gif"
  | "webp"
  | "bmp"
  | "tiff"
  | "ico"
  | "avif"
  | "heic"
  | "pdf"
  | "zip"
  | "gzip"
  | "7z"
  | "rar"
  | "tar"
  | "riff"
  | "wav"
  | "avi"
  | "mp3"
  | "flac"
  | "ogg"
  | "midi"
  | "iso-bmff"
  | "mp4"
  | "mov"
  | "m4a"
  | "ebml"
  | "webm"
  | "matroska"
  | "woff"
  | "woff2"
  | "ttf"
  | "otf"
  | "elf"
  | "pe"
  | "mach-o"
  | "sqlite"
  | "wasm";

export type FileTypeConfidence = "high" | "medium" | "none";
export type FileTypeConsistency =
  | "matched"
  | "conflict"
  | "magic-only"
  | "unverified"
  | "ambiguous"
  | "unknown";

export type FileTypeDiagnosticCode =
  | "EMPTY_FILE"
  | "TRUNCATED_SIGNATURE"
  | "UNKNOWN_SIGNATURE"
  | "AMBIGUOUS_MAGIC"
  | "UNRECOGNIZED_EXTENSION"
  | "UNRECOGNIZED_MIME"
  | "CLAIM_CONFLICT";

export interface FileTypeClaim {
  value: string | null;
  typeId: FileTypeId | null;
  recognized: boolean;
}

export interface FileTypeMagicMatch {
  typeId: FileTypeId;
  label: string;
  mime: string;
  confidence: Exclude<FileTypeConfidence, "none">;
  offset: number;
}

export interface FileTypeDiagnostic {
  code: FileTypeDiagnosticCode;
  severity: "info" | "warning";
  path: "file" | "extension" | "declaredMime" | "magic" | "consistency";
}

export interface FileTypeInspectionReport {
  version: 1;
  fileSize: number;
  extension: FileTypeClaim;
  declaredMime: FileTypeClaim;
  magic: {
    inspectedBytes: number;
    confidence: FileTypeConfidence;
    matches: FileTypeMagicMatch[];
  };
  consistency: FileTypeConsistency;
  diagnostics: FileTypeDiagnostic[];
}

export interface FileTypeInspectionResult {
  report: FileTypeInspectionReport;
  reportJson: string;
}

export interface FileTypeInspectionInput {
  fileName: string;
  declaredMime: string;
  fileSize: number;
  head: Uint8Array;
}

export interface SliceableFileSource {
  readonly name: string;
  readonly size: number;
  readonly type: string;
  slice(
    start?: number,
    end?: number,
  ): {
    readonly size: number;
    arrayBuffer(): Promise<ArrayBuffer>;
  };
}

export interface FileTypeWorkerRequest {
  task: "file-type";
  file: File;
}

export type FileInspectionWorkerRequest =
  | FileTypeWorkerRequest
  | import("./text-encoding-types").TextEncodingWorkerRequest
  | import("./hex-types").HexPageWorkerRequest
  | import("./archive-types").ArchiveWorkerRequest
  | import("../archive-workflows/types").ArchiveCreationRequest
  | import("../archive-workflows/types").ArchiveExtractionRequest;
