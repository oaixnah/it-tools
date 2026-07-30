export const maximumEncodingSampleBytes = 256 * 1024;
export const maximumEncodingPreviewBytes = 16 * 1024;
export const maximumEncodingPreviewCharacters = 4096;

export type TextEncodingId =
  | "ASCII"
  | "UTF-8"
  | "UTF-16LE"
  | "UTF-16BE"
  | "UTF-32LE"
  | "UTF-32BE"
  | string;

export type EncodingEvidence =
  "bom" | "strict" | "structural" | "heuristic" | "ambiguous" | "none";

export type TextEncodingDiagnosticCode =
  | "EMPTY_FILE"
  | "SHORT_SAMPLE"
  | "ASCII_AMBIGUOUS"
  | "NO_BOM_INFERENCE"
  | "TRUNCATED_CODE_UNIT"
  | "INVALID_UNICODE_SEQUENCE"
  | "LOW_CONFIDENCE"
  | "LIKELY_BINARY"
  | "UNSUPPORTED_PREVIEW_ENCODING"
  | "PREVIEW_TRUNCATED";

export interface TextEncodingCandidate {
  name: string;
  confidence: number;
  language?: string;
  supported: boolean;
  source: "unicode" | "chardet";
}

export interface TextEncodingDiagnostic {
  code: TextEncodingDiagnosticCode;
  severity: "info" | "warning";
  path: "file" | "sample" | "encoding" | "preview";
}

export interface TextEncodingReport {
  version: 1;
  fileSize: number;
  sampleBytes: number;
  bom: TextEncodingId | null;
  asciiOnly: boolean;
  strictUtf8: boolean;
  likelyBinary: boolean;
  primary: {
    encoding: TextEncodingId;
    evidence: EncodingEvidence;
    confidence: number | null;
  } | null;
  candidates: TextEncodingCandidate[];
  preview: {
    available: boolean;
    encoding: TextEncodingId | null;
    inputBytes: number;
    characters: number;
    truncated: boolean;
  };
  diagnostics: TextEncodingDiagnostic[];
}

export interface TextEncodingInspectionResult {
  report: TextEncodingReport;
  reportJson: string;
  preview: string | null;
}

export interface TextEncodingInspectionInput {
  fileSize: number;
  sample: Uint8Array;
}

export interface TextEncodingWorkerRequest {
  task: "text-encoding";
  file: File;
}
