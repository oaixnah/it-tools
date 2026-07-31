export const maximumSvgInputBytes = 2 * 1024 * 1024;
export const maximumSvgOutputBytes = 4 * 1024 * 1024;
export const maximumSvgNodes = 50_000;
export const maximumSvgAttributes = 200_000;
export const maximumSvgDepth = 256;
export const maximumSvgDiagnostics = 10_000;
export const maximumSvgRasterDimension = 8_192;
export const maximumSvgRasterPixels = 40_000_000;
export const maximumSvgPngOutputBytes = 25 * 1024 * 1024;
export const svgWorkerTimeoutMs = 30_000;

export interface SvgSafetyDiagnostic {
  code: string;
  severity: "warning";
  path: string;
  message: string;
}

export interface SvgAnalysis {
  nodeCount: number;
  attributeCount: number;
  maximumDepth: number;
  removedElements: number;
  removedAttributes: number;
  removedComments: number;
}

export interface SvgTextArtifact {
  schemaVersion: 1;
  content: string;
  fileName: string;
  mediaType: string;
  bytes: number;
}

export interface SanitizedSvg {
  schemaVersion: 1;
  safe: true;
  changed: boolean;
  inputBytes: number;
  svg: SvgTextArtifact;
  report: SvgTextArtifact;
  analysis: SvgAnalysis;
  diagnostics: SvgSafetyDiagnostic[];
}

export type SvgFormattingMode = "pretty" | "minified";

export interface FormatSvgRequest {
  source: string;
  mode: SvgFormattingMode;
}

export interface FormattedSvg {
  schemaVersion: 1;
  mode: SvgFormattingMode;
  changedBySanitization: boolean;
  artifact: SvgTextArtifact;
  analysis: SvgAnalysis;
  diagnostics: SvgSafetyDiagnostic[];
}

export type SvgConversionMode = "data-uri" | "png";

export interface SvgDataUriResult {
  schemaVersion: 1;
  mode: "data-uri";
  changedBySanitization: boolean;
  artifact: SvgTextArtifact;
  analysis: SvgAnalysis;
  diagnostics: SvgSafetyDiagnostic[];
}

export interface SvgPngPlan {
  schemaVersion: 1;
  mode: "png";
  svg: string;
  width: number;
  height: number;
  changedBySanitization: boolean;
  analysis: SvgAnalysis;
  diagnostics: SvgSafetyDiagnostic[];
}
