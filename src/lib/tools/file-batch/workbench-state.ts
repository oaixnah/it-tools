import type { FileBatchSnapshot } from "./types";

export type FileBatchSelectionFailure =
  "tooFew" | "tooMany" | "fileTooLarge" | "batchTooLarge";

export interface FileBatchSelectionRules {
  minimumItems: number;
  maximumItems: number;
  maximumInputBytesPerItem: number;
  maximumInputBytesTotal: number;
}

export interface FileBatchSelectionCopy {
  tooFew?: string;
  tooMany: string;
  fileTooLarge: string;
  batchTooLarge: string;
}

export type FileBatchSelectionValidation =
  | { ok: true; files: File[] }
  | { ok: false; reason: FileBatchSelectionFailure };

export function createFileBatchSelectionRules(
  limits: Pick<
    FileBatchSelectionRules,
    "maximumItems" | "maximumInputBytesPerItem" | "maximumInputBytesTotal"
  >,
  minimumItems: number,
): FileBatchSelectionRules {
  return {
    minimumItems,
    maximumItems: limits.maximumItems,
    maximumInputBytesPerItem: limits.maximumInputBytesPerItem,
    maximumInputBytesTotal: limits.maximumInputBytesTotal,
  };
}

export function validateFileBatchSelection(
  files: readonly File[],
  rules: FileBatchSelectionRules,
): FileBatchSelectionValidation {
  if (files.length < rules.minimumItems) {
    return { ok: false, reason: "tooFew" };
  }
  if (files.length > rules.maximumItems) {
    return { ok: false, reason: "tooMany" };
  }
  if (files.some((file) => file.size > rules.maximumInputBytesPerItem)) {
    return { ok: false, reason: "fileTooLarge" };
  }
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > rules.maximumInputBytesTotal) {
    return { ok: false, reason: "batchTooLarge" };
  }
  return { ok: true, files: [...files] };
}

export interface FileBatchWorkbenchState<TArtifact> {
  files: File[];
  snapshot: FileBatchSnapshot | null;
  artifact: TArtifact | null;
  error: string | null;
  packaging: boolean;
}

export function createInitialFileBatchWorkbenchState<
  TArtifact,
>(): FileBatchWorkbenchState<TArtifact> {
  return {
    files: [],
    snapshot: null,
    artifact: null,
    error: null,
    packaging: false,
  };
}

export type FileBatchWorkbenchAction<TArtifact> =
  | {
      type: "select-files";
      files: readonly File[];
      rules: FileBatchSelectionRules;
      copy: FileBatchSelectionCopy;
    }
  | {
      type: "remove-file";
      index: number;
      rules: FileBatchSelectionRules;
      copy: FileBatchSelectionCopy;
    }
  | { type: "clear" }
  | { type: "reset" }
  | { type: "queue-failed"; message: string }
  | { type: "snapshot"; snapshot: FileBatchSnapshot | null }
  | { type: "artifact"; artifact: TArtifact }
  | { type: "set-error"; message: string | null }
  | { type: "packaging-started" }
  | { type: "packaging-settled"; error: string | null };

function selectionState<TArtifact>(
  files: readonly File[],
  rules: FileBatchSelectionRules,
  copy: FileBatchSelectionCopy,
): FileBatchWorkbenchState<TArtifact> {
  const selection = validateFileBatchSelection(files, rules);
  if (!selection.ok) {
    return {
      files: [],
      snapshot: null,
      artifact: null,
      error: copy[selection.reason] ?? null,
      packaging: false,
    };
  }
  return {
    files: selection.files,
    snapshot: null,
    artifact: null,
    error: null,
    packaging: false,
  };
}

export function fileBatchWorkbenchReducer<TArtifact>(
  state: FileBatchWorkbenchState<TArtifact>,
  action: FileBatchWorkbenchAction<TArtifact>,
): FileBatchWorkbenchState<TArtifact> {
  switch (action.type) {
    case "select-files":
      return selectionState(action.files, action.rules, action.copy);
    case "remove-file":
      return selectionState(
        state.files.filter((_, index) => index !== action.index),
        action.rules,
        action.copy,
      );
    case "clear":
      return createInitialFileBatchWorkbenchState();
    case "reset":
      return {
        ...state,
        snapshot: null,
        artifact: null,
        error: null,
        packaging: false,
      };
    case "queue-failed":
      return {
        ...state,
        snapshot: null,
        artifact: null,
        error: action.message,
        packaging: false,
      };
    case "snapshot":
      return { ...state, snapshot: action.snapshot };
    case "artifact":
      return { ...state, artifact: action.artifact };
    case "set-error":
      return { ...state, error: action.message };
    case "packaging-started":
      return { ...state, packaging: true, error: null };
    case "packaging-settled":
      return { ...state, packaging: false, error: action.error };
  }
}

export function fileBatchInputBytes(files: readonly File[]): number {
  return files.reduce((sum, file) => sum + file.size, 0);
}

export function fileBatchProgressPercent(
  snapshot: FileBatchSnapshot | null,
): number {
  return Math.round((snapshot?.summary.progress ?? 0) * 100);
}

export function fileBatchRetainedSucceeded(
  snapshot: FileBatchSnapshot | null,
): number {
  return snapshot?.items.filter((item) => item.output !== null).length ?? 0;
}
