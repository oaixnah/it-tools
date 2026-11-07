export type MergeConflictResolutionKind =
  | "current"
  | "base"
  | "incoming"
  | "both-current-first"
  | "both-incoming-first"
  | "delete"
  | "custom";

export interface MergeConflictResolution {
  kind: MergeConflictResolutionKind;
  text?: string;
}

export interface MergeConflictBlock {
  id: string;
  startLine: number;
  endLine: number;
  markerLength: number;
  currentLabel: string;
  baseLabel?: string;
  incomingLabel: string;
  current: string;
  base?: string;
  incoming: string;
}

export type MergeConflictSegment =
  | { kind: "text"; text: string }
  | { kind: "conflict"; conflict: MergeConflictBlock };

export interface MergeConflictDocument {
  segments: MergeConflictSegment[];
  conflicts: MergeConflictBlock[];
}

export type MergeConflictRequest =
  | { operation: "parse"; text: string }
  | {
      operation: "resolve";
      document: MergeConflictDocument;
      resolutions: Record<string, MergeConflictResolution>;
    };

export type MergeConflictResponse =
  | {
      operation: "parse";
      document: MergeConflictDocument;
      conflictCount: number;
    }
  | {
      operation: "resolve";
      text: string;
      conflictCount: number;
      outputBytes: number;
    };
