export interface ParsedSemVer {
  version: string;
  major: string;
  minor: string;
  patch: string;
  prerelease: string[];
  build: string[];
}

export interface SemVerCompareRequest {
  mode: "compare";
  left: string;
  right: string;
}

export interface SemVerRangeRequest {
  mode: "range";
  version: string;
  range: string;
}

export type SemVerRequest = SemVerCompareRequest | SemVerRangeRequest;

export type SemVerComparison = -1 | 0 | 1;
export type SemVerRelation = "less" | "equal" | "greater";

export interface SemVerCompareResult {
  mode: "compare";
  left: ParsedSemVer;
  right: ParsedSemVer;
  comparison: SemVerComparison;
  relation: SemVerRelation;
}

export interface SemVerRangeResult {
  mode: "range";
  version: ParsedSemVer;
  range: string;
  satisfies: boolean;
  matchedAlternative: number | null;
}

export type SemVerResult = SemVerCompareResult | SemVerRangeResult;
