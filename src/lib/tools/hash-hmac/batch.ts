import {
  fileBatchItemStatuses,
  type FileBatchItemStatus,
} from "@/lib/tools/file-batch/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import { isHashAlgorithm, supportsHashMode } from "./algorithms";
import type { HashAlgorithm, HashMode, HashOutputEncoding } from "./types";

export const hashBatchSchemaVersion = 1 as const;
export const maximumHashBatchItems = 100;
export const maximumHashBatchInputBytes = 100 * 1024 * 1024;
export const hashBatchConcurrency = 2;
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
  const terminal = ["succeeded", "failed", "cancelled"] as const;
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
    fileBatchItemStatuses.includes(item.status) &&
    terminal.includes(item.status as (typeof terminal)[number]) &&
    (item.digest === undefined ||
      (typeof item.digest === "string" && item.digest.length > 0)) &&
    (item.errorCode === undefined ||
      (typeof item.errorCode === "string" &&
        /^[A-Z][A-Z0-9_]{0,63}$/u.test(item.errorCode))) &&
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
    total: input.items.length,
    succeeded: input.items.filter((item) => item.status === "succeeded").length,
    failed: input.items.filter((item) => item.status === "failed").length,
    cancelled: input.items.filter((item) => item.status === "cancelled").length,
    inputBytes: input.items.reduce((sum, item) => sum + item.byteLength, 0),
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
    value: {
      manifest,
      text: `${JSON.stringify(manifest, null, 2)}\n`,
      downloadName: `it-tools-${input.mode}-batch-${input.algorithm
        .toLowerCase()
        .replaceAll(/[^a-z0-9]+/gu, "-")}.json`,
    },
  };
}
