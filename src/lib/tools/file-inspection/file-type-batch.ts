import {
  fileBatchItemStatuses,
  type FileBatchItemStatus,
} from "@/lib/tools/file-batch/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumMagicBytes,
  type FileTypeConsistency,
  type FileTypeInspectionReport,
} from "./types";

export const fileTypeBatchSchemaVersion = 1 as const;
export const maximumFileTypeBatchItems = 100;
export const maximumFileTypeBatchInputBytes = 100 * 1024 * 1024;
export const maximumFileTypeBatchInputBytesPerItem = 100 * 1024 * 1024;
export const fileTypeBatchConcurrency = 2;
export const maximumFileTypeBatchOutputBytesPerItem = 64 * 1024;
export const maximumFileTypeBatchRetainedOutputBytes = 8 * 1024 * 1024;

export const fileTypeConsistencies = [
  "matched",
  "conflict",
  "magic-only",
  "unverified",
  "ambiguous",
  "unknown",
] as const satisfies readonly FileTypeConsistency[];

export interface FileTypeBatchReportItem {
  ordinal: number;
  fileName: string;
  byteLength: number;
  status: FileBatchItemStatus;
  report?: FileTypeInspectionReport;
  errorCode?: string;
}

export interface FileTypeBatchManifest {
  schemaVersion: typeof fileTypeBatchSchemaVersion;
  task: "file-type";
  summary: {
    total: number;
    succeeded: number;
    failed: number;
    cancelled: number;
    inputBytes: number;
    consistencyCounts: Record<FileTypeConsistency, number>;
  };
  items: FileTypeBatchReportItem[];
}

export interface FileTypeBatchManifestArtifact {
  manifest: FileTypeBatchManifest;
  text: string;
  downloadName: "it-tools-file-type-batch.json";
}

function failure(message: string, path: string) {
  return {
    ok: false as const,
    error: { code: "INVALID_INPUT" as const, message, path },
  };
}

function safeFileName(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0) return false;
  if (new TextEncoder().encode(value).byteLength > 1024) return false;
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

function validReport(report: FileTypeInspectionReport, byteLength: number) {
  return (
    report &&
    typeof report === "object" &&
    report.version === 1 &&
    report.fileSize === byteLength &&
    fileTypeConsistencies.includes(report.consistency) &&
    report.magic &&
    typeof report.magic === "object" &&
    Number.isSafeInteger(report.magic.inspectedBytes) &&
    report.magic.inspectedBytes >= 0 &&
    report.magic.inspectedBytes <= Math.min(byteLength, maximumMagicBytes) &&
    (report.magic.confidence === "high" ||
      report.magic.confidence === "medium" ||
      report.magic.confidence === "none") &&
    Array.isArray(report.magic.matches) &&
    Array.isArray(report.diagnostics) &&
    report.extension &&
    typeof report.extension === "object" &&
    report.declaredMime &&
    typeof report.declaredMime === "object"
  );
}

function validItem(item: FileTypeBatchReportItem, index: number) {
  const terminal = ["succeeded", "failed", "cancelled"] as const;
  return (
    item &&
    typeof item === "object" &&
    item.ordinal === index + 1 &&
    safeFileName(item.fileName) &&
    Number.isSafeInteger(item.byteLength) &&
    item.byteLength >= 0 &&
    item.byteLength <= maximumFileTypeBatchInputBytesPerItem &&
    fileBatchItemStatuses.includes(item.status) &&
    terminal.includes(item.status as (typeof terminal)[number]) &&
    (item.errorCode === undefined ||
      (typeof item.errorCode === "string" &&
        /^[A-Z][A-Z0-9_]{0,63}$/u.test(item.errorCode))) &&
    (item.status === "succeeded"
      ? item.report !== undefined &&
        validReport(item.report, item.byteLength) &&
        item.errorCode === undefined
      : item.report === undefined && item.errorCode !== undefined)
  );
}

export function createFileTypeBatchManifest(input: {
  items: FileTypeBatchReportItem[];
}): ToolExecutionResult<FileTypeBatchManifestArtifact> {
  if (!input || typeof input !== "object") {
    return failure("File type batch input must be an object.", "batch");
  }
  if (
    !Array.isArray(input.items) ||
    input.items.length < 2 ||
    input.items.length > maximumFileTypeBatchItems
  ) {
    return failure(
      `A file type batch must contain 2–${maximumFileTypeBatchItems} report items.`,
      "items",
    );
  }
  for (const [index, item] of input.items.entries()) {
    if (!validItem(item, index)) {
      return failure(
        "A file type batch report item is invalid.",
        `items.${index}`,
      );
    }
  }
  const inputBytes = input.items.reduce(
    (sum, item) => sum + item.byteLength,
    0,
  );
  if (inputBytes > maximumFileTypeBatchInputBytes) {
    return failure("The file type batch exceeds the input limit.", "items");
  }
  const consistencyCounts = Object.fromEntries(
    fileTypeConsistencies.map((consistency) => [consistency, 0]),
  ) as Record<FileTypeConsistency, number>;
  for (const item of input.items) {
    if (item.report) consistencyCounts[item.report.consistency] += 1;
  }
  const manifest: FileTypeBatchManifest = {
    schemaVersion: fileTypeBatchSchemaVersion,
    task: "file-type",
    summary: {
      total: input.items.length,
      succeeded: input.items.filter((item) => item.status === "succeeded")
        .length,
      failed: input.items.filter((item) => item.status === "failed").length,
      cancelled: input.items.filter((item) => item.status === "cancelled")
        .length,
      inputBytes,
      consistencyCounts,
    },
    items: input.items.map((item) => ({
      ...item,
      ...(item.report
        ? {
            report: {
              ...item.report,
              extension: { ...item.report.extension },
              declaredMime: { ...item.report.declaredMime },
              magic: {
                ...item.report.magic,
                matches: item.report.magic.matches.map((match) => ({
                  ...match,
                })),
              },
              diagnostics: item.report.diagnostics.map((diagnostic) => ({
                ...diagnostic,
              })),
            },
          }
        : {}),
    })),
  };
  return {
    ok: true,
    value: {
      manifest,
      text: `${JSON.stringify(manifest, null, 2)}\n`,
      downloadName: "it-tools-file-type-batch.json",
    },
  };
}
