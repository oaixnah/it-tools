import {
  createNonImageFileBatchArtifact,
  isSafeFileBatchErrorCode,
  isTerminalFileBatchStatus,
  maximumNonImageFileBatchInputBytes,
  maximumNonImageFileBatchItems,
  nonImageFileBatchConcurrency,
  summarizeNonImageFileBatch,
} from "@/lib/tools/file-batch/non-image-contract";
import type { FileBatchItemStatus } from "@/lib/tools/file-batch/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import { isHashAlgorithm, supportsHashMode } from "./algorithms";
import type { HashAlgorithm, HashMode, HashOutputEncoding } from "./types";

export const hashBatchSchemaVersion = 1 as const;
export const maximumHashBatchItems = maximumNonImageFileBatchItems;
export const maximumHashBatchInputBytes = maximumNonImageFileBatchInputBytes;
export const hashBatchConcurrency = nonImageFileBatchConcurrency;
export const maximumHashBatchRetainedOutputBytes = 1024 * 1024;

const outputEncodings = ["hex", "base64", "base64url"] as const;

export interface HashBatchReportItem {
  ordinal: number;
  fileName: string;
  byteLength: number;
  status: FileBatchItemStatus;
  digest?: string;
  errorCode?: string;
}

export interface HashBatchDuplicateCandidateGroup {
  byteLength: number;
  digest: string;
  files: Array<{ ordinal: number; fileName: string }>;
}

export interface HashBatchManifest {
  schemaVersion: typeof hashBatchSchemaVersion;
  mode: HashMode;
  algorithm: HashAlgorithm;
  outputEncoding: HashOutputEncoding;
  summary: {
    total: number;
    succeeded: number;
    failed: number;
    cancelled: number;
    inputBytes: number;
    duplicateCandidateGroups: number;
  };
  duplicateCandidates: HashBatchDuplicateCandidateGroup[];
  items: HashBatchReportItem[];
}

export interface HashBatchManifestArtifact {
  manifest: HashBatchManifest;
  text: string;
  downloadName: string;
}

function failure(message: string, path: string) {
  return {
    ok: false as const,
    error: { code: "INVALID_INPUT" as const, message, path },
  };
}

function containsControlCharacter(value: string) {
  return Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint <= 0x1f || codePoint === 0x7f;
  });
}

function validReportItem(item: HashBatchReportItem, index: number) {
  return (
    item &&
    typeof item === "object" &&
    item.ordinal === index + 1 &&
    typeof item.fileName === "string" &&
    item.fileName.length > 0 &&
    item.fileName.length <= 1024 &&
    !containsControlCharacter(item.fileName) &&
    Number.isSafeInteger(item.byteLength) &&
    item.byteLength >= 0 &&
    isTerminalFileBatchStatus(item.status) &&
    (item.digest === undefined ||
      (typeof item.digest === "string" && item.digest.length > 0)) &&
    (item.errorCode === undefined ||
      isSafeFileBatchErrorCode(item.errorCode)) &&
    (item.status === "succeeded"
      ? item.digest !== undefined && item.errorCode === undefined
      : item.digest === undefined && item.errorCode !== undefined)
  );
}

export function createHashBatchManifest(input: {
  mode: HashMode;
  algorithm: HashAlgorithm;
  outputEncoding: HashOutputEncoding;
  items: HashBatchReportItem[];
}): ToolExecutionResult<HashBatchManifestArtifact> {
  if (!input || typeof input !== "object") {
    return failure("Batch report input must be an object.", "batch");
  }
  if (!isHashAlgorithm(input.algorithm)) {
    return failure("The batch Hash algorithm is invalid.", "algorithm");
  }
  if (!supportsHashMode(input.algorithm, input.mode)) {
    return failure(
      "The batch mode is not supported by the selected algorithm.",
      "mode",
    );
  }
  if (!outputEncodings.includes(input.outputEncoding)) {
    return failure("The batch output encoding is invalid.", "outputEncoding");
  }
  if (
    !Array.isArray(input.items) ||
    input.items.length < 2 ||
    input.items.length > maximumHashBatchItems
  ) {
    return failure(
      `A Hash batch must contain 2–${maximumHashBatchItems} report items.`,
      "items",
    );
  }
  for (const [index, item] of input.items.entries()) {
    if (!validReportItem(item, index)) {
      return failure("A Hash batch report item is invalid.", `items.${index}`);
    }
  }

  const groups = new Map<string, HashBatchDuplicateCandidateGroup>();
  for (const item of input.items) {
    if (item.status !== "succeeded" || !item.digest) continue;
    const key = `${item.byteLength}:${item.digest}`;
    const group = groups.get(key) ?? {
      byteLength: item.byteLength,
      digest: item.digest,
      files: [],
    };
    group.files.push({ ordinal: item.ordinal, fileName: item.fileName });
    groups.set(key, group);
  }
  const duplicateCandidates = [...groups.values()]
    .filter((group) => group.files.length > 1)
    .sort((left, right) => left.files[0]!.ordinal - right.files[0]!.ordinal);
  const summary = {
    ...summarizeNonImageFileBatch(input.items),
    duplicateCandidateGroups: duplicateCandidates.length,
  };
  const manifest: HashBatchManifest = {
    schemaVersion: hashBatchSchemaVersion,
    mode: input.mode,
    algorithm: input.algorithm,
    outputEncoding: input.outputEncoding,
    summary,
    duplicateCandidates,
    items: input.items.map((item) => ({ ...item })),
  };
  return {
    ok: true,
    value: createNonImageFileBatchArtifact(
      manifest,
      `it-tools-${input.mode}-batch-${input.algorithm
        .toLowerCase()
        .replaceAll(/[^a-z0-9]+/gu, "-")}.json`,
    ),
  };
}
