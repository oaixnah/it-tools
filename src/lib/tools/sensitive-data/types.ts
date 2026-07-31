export const maximumSensitiveDataInputBytes = 1024 * 1024;
export const maximumSensitiveDataLines = 100_000;
export const maximumSensitiveDataFindings = 10_000;
export const maximumSensitiveDataReportBytes = 4 * 1024 * 1024;
export const maximumSensitiveDataOutputBytes = 2 * 1024 * 1024;

export type SensitiveDataConfidence = "high" | "candidate";

export type SensitiveDataKind =
  | "private-key"
  | "bearer-token"
  | "sensitive-assignment"
  | "credential-uri"
  | "jwt"
  | "email"
  | "payment-card"
  | "international-phone"
  | "ipv4";

export interface SensitiveDataLocation {
  startOffset: number;
  endOffset: number;
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
}

export interface SensitiveDataFinding extends SensitiveDataLocation {
  id: string;
  kind: SensitiveDataKind;
  rule: string;
  confidence: SensitiveDataConfidence;
}

export interface SensitiveDataScanReport {
  schemaVersion: 1;
  scanKind: "secret" | "personal-data";
  findingCount: number;
  truncated: boolean;
  inputBytes: number;
  lineCount: number;
  counts: Partial<Record<SensitiveDataKind, number>>;
  findings: SensitiveDataFinding[];
}

export interface SecretScanResult {
  schemaVersion: 1;
  report: SensitiveDataScanReport;
  reportJson: string;
  outputBytes: number;
  fileName: "secret-scan-report.json";
}

export interface PersonalDataScanResult {
  schemaVersion: 1;
  report: SensitiveDataScanReport;
  reportJson: string;
  outputBytes: number;
  fileName: "personal-data-scan-report.json";
}

export interface SensitiveDataRedactionResult {
  schemaVersion: 1;
  redactedText: string;
  findingCount: number;
  counts: Partial<Record<SensitiveDataKind, number>>;
  findings: SensitiveDataFinding[];
  inputBytes: number;
  outputBytes: number;
  fileName: "redacted.txt";
}
