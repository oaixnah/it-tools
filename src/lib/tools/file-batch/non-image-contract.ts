import type { ToolExecutionResult } from "../types";
import {
  createFileBatchArtifactContract,
  type FileBatchArtifactContract,
  type FileBatchArtifactSource,
} from "./artifact-contract";
import type { FileBatchItemStatus } from "./types";

export const minimumNonImageFileBatchItems = 2;
export const maximumNonImageFileBatchItems = 100;
export const maximumNonImageFileBatchInputBytes = 100 * 1024 * 1024;
export const nonImageFileBatchConcurrency = 2;

export interface NonImageFileBatchReportItemBase {
  ordinal: number;
  fileName: string;
  byteLength: number;
  status: FileBatchItemStatus;
  errorCode?: string;
}

export interface NonImageFileBatchSummary {
  total: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  inputBytes: number;
}

const terminalStatuses = ["succeeded", "failed", "cancelled"] as const;
const errorCodePattern = /^[A-Z][A-Z0-9_]{0,63}$/u;

export function isTerminalFileBatchStatus(
  value: unknown,
): value is (typeof terminalStatuses)[number] {
  return terminalStatuses.includes(value as (typeof terminalStatuses)[number]);
}

export function isSafeFileBatchErrorCode(value: unknown): value is string {
  return typeof value === "string" && errorCodePattern.test(value);
}

export function summarizeNonImageFileBatch(
  items: readonly NonImageFileBatchReportItemBase[],
): NonImageFileBatchSummary {
  return {
    total: items.length,
    succeeded: items.filter((item) => item.status === "succeeded").length,
    failed: items.filter((item) => item.status === "failed").length,
    cancelled: items.filter((item) => item.status === "cancelled").length,
    inputBytes: items.reduce((sum, item) => sum + item.byteLength, 0),
  };
}

export function createNonImageFileBatchArtifact<
  TManifest,
  TDownloadName extends string,
>(manifest: TManifest, downloadName: TDownloadName) {
  return {
    manifest,
    text: `${JSON.stringify(manifest, null, 2)}\n`,
    downloadName,
  };
}

export function createNonImageFileBatchArtifactContract<TResult, TArtifact>(
  createArtifact: (
    source: FileBatchArtifactSource<TResult>,
  ) => ToolExecutionResult<TArtifact>,
): FileBatchArtifactContract<TResult, TArtifact> {
  return createFileBatchArtifactContract("manifest", createArtifact);
}
