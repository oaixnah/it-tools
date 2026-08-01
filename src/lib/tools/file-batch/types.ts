import type { ToolError, ToolExecutionResult, ToolProgress } from "../types";

export const fileBatchSchemaVersion = 1 as const;
export const fileBatchItemStatuses = [
  "queued",
  "running",
  "succeeded",
  "failed",
  "cancelled",
] as const;
export const fileBatchStatuses = [
  "idle",
  "running",
  "completed",
  "cancelled",
] as const;

export type FileBatchItemStatus = (typeof fileBatchItemStatuses)[number];
export type FileBatchStatus = (typeof fileBatchStatuses)[number];

export interface FileBatchLimits {
  maximumItems: number;
  maximumInputBytesPerItem: number;
  maximumInputBytesTotal: number;
  maximumOutputBytesPerItem: number;
  maximumRetainedOutputBytes: number;
}

export const fileBatchHardLimits: Readonly<FileBatchLimits> = Object.freeze({
  maximumItems: 100,
  maximumInputBytesPerItem: 100 * 1024 * 1024,
  maximumInputBytesTotal: 100 * 1024 * 1024,
  maximumOutputBytesPerItem: 100 * 1024 * 1024,
  maximumRetainedOutputBytes: 100 * 1024 * 1024,
});

export const defaultFileBatchConcurrency = 2;
export const maximumFileBatchConcurrency = 4;
export const maximumFileBatchNameBytes = 1024;

export interface FileBatchInputMetadata {
  fileName: string;
  mediaType: string;
  bytes: number;
}

export interface FileBatchOutput {
  blob: Blob;
  fileName: string;
  mediaType: string;
}

export interface FileBatchItemProgress {
  phase: string;
  completed: number;
  total: number;
  ratio: number;
}

export interface FileBatchItemSnapshot {
  id: string;
  input: FileBatchInputMetadata;
  status: FileBatchItemStatus;
  progress: FileBatchItemProgress;
  output: FileBatchOutput | null;
  outputReleased: boolean;
  error?: ToolError;
}

export interface FileBatchSummary {
  queued: number;
  running: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  settled: number;
  total: number;
  inputBytes: number;
  retainedOutputBytes: number;
  progress: number;
}

export interface FileBatchSnapshot {
  schemaVersion: typeof fileBatchSchemaVersion;
  id: string;
  status: FileBatchStatus;
  disposed: boolean;
  concurrency: number;
  limits: FileBatchLimits;
  items: readonly FileBatchItemSnapshot[];
  summary: FileBatchSummary;
}

export interface FileBatchProcessorContext {
  signal: AbortSignal;
  reportProgress(progress: ToolProgress): void;
}

export type FileBatchProcessor = (
  file: File,
  context: FileBatchProcessorContext,
) => Promise<ToolExecutionResult<FileBatchOutput>>;

export interface CreateFileBatchOptions {
  concurrency?: number;
  limits?: Partial<FileBatchLimits>;
  createId?: () => string;
}

export interface FileBatchQueue {
  getSnapshot(): FileBatchSnapshot;
  subscribe(listener: (snapshot: FileBatchSnapshot) => void): () => void;
  run(): Promise<FileBatchSnapshot>;
  cancelItem(id: string): boolean;
  cancelAll(): boolean;
  releaseResult(id: string): boolean;
  releaseAllResults(): number;
  dispose(): boolean;
}
