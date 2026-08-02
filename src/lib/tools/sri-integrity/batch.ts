import {
  fileBatchItemStatuses,
  type FileBatchItemStatus,
} from "@/lib/tools/file-batch/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import { sriAlgorithms, type SriAlgorithm } from "./types";

export const sriBatchSchemaVersion = 1 as const;
export const maximumSriBatchItems = 100;
export const maximumSriBatchInputBytes = 100 * 1024 * 1024;
export const sriBatchConcurrency = 2;
export const maximumSriBatchRetainedOutputBytes = 1024 * 1024;

export interface SriBatchReportItem {
  ordinal: number;
  fileName: string;
  byteLength: number;
  status: FileBatchItemStatus;
  metadata?: string;
  errorCode?: string;
}

export interface SriBatchManifest {
  schemaVersion: typeof sriBatchSchemaVersion;
  mode: "generate";
  algorithms: SriAlgorithm[];
  summary: {
    total: number;
    succeeded: number;
    failed: number;
    cancelled: number;
    inputBytes: number;
  };
  items: SriBatchReportItem[];
}

export interface SriBatchManifestArtifact {
  manifest: SriBatchManifest;
  text: string;
  downloadName: "it-tools-sri-batch.json";
}

function failure(message: string, path: string) {
  return {
    ok: false as const,
    error: { code: "INVALID_INPUT" as const, message, path },
  };
}

function safeFileName(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0) return false;
  const encoded = new TextEncoder().encode(value);
  if (encoded.byteLength > 1024) return false;
  return !Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return (
      character === "/" ||
      character === "\\" ||
      codePoint <= 0x1f ||
      codePoint === 0x7f
    );
  });
}

function validItem(item: SriBatchReportItem, index: number) {
  const terminal = ["succeeded", "failed", "cancelled"] as const;
  return (
    item &&
    typeof item === "object" &&
    item.ordinal === index + 1 &&
    safeFileName(item.fileName) &&
    Number.isSafeInteger(item.byteLength) &&
    item.byteLength >= 0 &&
    fileBatchItemStatuses.includes(item.status) &&
    terminal.includes(item.status as (typeof terminal)[number]) &&
    (item.metadata === undefined ||
      (typeof item.metadata === "string" &&
        item.metadata.length > 0 &&
        item.metadata.length <= 1024)) &&
    (item.errorCode === undefined ||
      (typeof item.errorCode === "string" &&
        /^[A-Z][A-Z0-9_]{0,63}$/u.test(item.errorCode))) &&
    (item.status === "succeeded"
      ? item.metadata !== undefined && item.errorCode === undefined
      : item.metadata === undefined && item.errorCode !== undefined)
  );
}

export function createSriBatchManifest(input: {
  algorithms: readonly SriAlgorithm[];
  items: SriBatchReportItem[];
}): ToolExecutionResult<SriBatchManifestArtifact> {
  if (!input || typeof input !== "object") {
    return failure("SRI batch input must be an object.", "batch");
  }
  if (!Array.isArray(input.algorithms) || input.algorithms.length === 0) {
    return failure("At least one SRI algorithm is required.", "algorithms");
  }
  const requested = new Set(input.algorithms);
  if (
    requested.size !== input.algorithms.length ||
    input.algorithms.some((algorithm) => !sriAlgorithms.includes(algorithm))
  ) {
    return failure("The SRI batch algorithms are invalid.", "algorithms");
  }
  const algorithms = sriAlgorithms.filter((algorithm) =>
    requested.has(algorithm),
  );
  if (
    !Array.isArray(input.items) ||
    input.items.length < 2 ||
    input.items.length > maximumSriBatchItems
  ) {
    return failure(
      `An SRI batch must contain 2–${maximumSriBatchItems} report items.`,
      "items",
    );
  }
  for (const [index, item] of input.items.entries()) {
    if (!validItem(item, index)) {
      return failure("An SRI batch report item is invalid.", `items.${index}`);
    }
  }
  const summary = {
    total: input.items.length,
    succeeded: input.items.filter((item) => item.status === "succeeded").length,
    failed: input.items.filter((item) => item.status === "failed").length,
    cancelled: input.items.filter((item) => item.status === "cancelled").length,
    inputBytes: input.items.reduce((sum, item) => sum + item.byteLength, 0),
  };
  const manifest: SriBatchManifest = {
    schemaVersion: sriBatchSchemaVersion,
    mode: "generate",
    algorithms,
    summary,
    items: input.items.map((item) => ({ ...item })),
  };
  return {
    ok: true,
    value: {
      manifest,
      text: `${JSON.stringify(manifest, null, 2)}\n`,
      downloadName: "it-tools-sri-batch.json",
    },
  };
}
