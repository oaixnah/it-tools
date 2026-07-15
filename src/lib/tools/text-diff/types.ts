export const maxDiffEditLength = 100_000;

export type TextDiffGranularity = "line" | "word";
export type TextDiffSegmentKind = "equal" | "added" | "removed";

export interface TextDiffRequest {
  left: string;
  right: string;
  leftFileName?: string;
  rightFileName?: string;
  granularity: TextDiffGranularity;
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
}

export interface TextDiffSegment {
  kind: TextDiffSegmentKind;
  value: string;
}

export interface TextDiffSummary {
  added: number;
  removed: number;
  changed: number;
  unchanged: number;
}

export interface TextDiffResponse {
  segments: TextDiffSegment[];
  summary: TextDiffSummary;
  patch: string;
}
