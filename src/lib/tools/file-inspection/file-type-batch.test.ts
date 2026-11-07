import { describe, expect, it } from "vitest";

import { inspectFileType } from "./transform";
import {
  createFileTypeBatchManifest,
  fileTypeBatchConcurrency,
  fileTypeBatchSchemaVersion,
  maximumFileTypeBatchInputBytes,
  maximumFileTypeBatchInputBytesPerItem,
  maximumFileTypeBatchItems,
  maximumFileTypeBatchOutputBytesPerItem,
  maximumFileTypeBatchRetainedOutputBytes,
} from "./file-type-batch";

function reportFor(fileName: string, declaredMime: string, head: Uint8Array) {
  const result = inspectFileType({
    fileName,
    declaredMime,
    fileSize: head.byteLength,
    head,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value.report;
}

describe("File type batch contract", () => {
  it("locks count, memory, concurrency, output, and schema budgets", () => {
    expect(fileTypeBatchSchemaVersion).toBe(1);
    expect(maximumFileTypeBatchItems).toBe(100);
    expect(maximumFileTypeBatchInputBytesPerItem).toBe(100 * 1024 * 1024);
    expect(maximumFileTypeBatchInputBytes).toBe(100 * 1024 * 1024);
    expect(maximumFileTypeBatchOutputBytesPerItem).toBe(64 * 1024);
    expect(maximumFileTypeBatchRetainedOutputBytes).toBe(8 * 1024 * 1024);
    expect(fileTypeBatchConcurrency).toBe(2);
  });

  it("creates deterministic reports and consistency counts", () => {
    const png = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const matched = reportFor("image.png", "image/png", png);
    const conflict = reportFor("image.jpg", "image/jpeg", png);
    const result = createFileTypeBatchManifest({
      items: [
        {
          ordinal: 1,
          fileName: "image.png",
          byteLength: 8,
          status: "succeeded",
          report: matched,
        },
        {
          ordinal: 2,
          fileName: "image.jpg",
          byteLength: 8,
          status: "succeeded",
          report: conflict,
        },
        {
          ordinal: 3,
          fileName: "broken.bin",
          byteLength: 3,
          status: "failed",
          errorCode: "INTERNAL_ERROR",
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.manifest.summary).toEqual({
      total: 3,
      succeeded: 2,
      failed: 1,
      cancelled: 0,
      inputBytes: 19,
      consistencyCounts: {
        matched: 1,
        conflict: 1,
        "magic-only": 0,
        unverified: 0,
        ambiguous: 0,
        unknown: 0,
      },
    });
    expect(result.value.manifest.items[1]?.report?.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "CLAIM_CONFLICT" }),
      ]),
    );
    expect(JSON.parse(result.value.text)).toEqual(result.value.manifest);
    expect(result.value.downloadName).toBe("it-tools-file-type-batch.json");
  });

  it("rejects malformed names, totals, ordinals, reports, and statuses", () => {
    const report = reportFor("one.bin", "", new Uint8Array([1]));
    const valid = {
      items: [
        {
          ordinal: 1,
          fileName: "one.bin",
          byteLength: 1,
          status: "succeeded" as const,
          report,
        },
        {
          ordinal: 2,
          fileName: "two.bin",
          byteLength: 1,
          status: "succeeded" as const,
          report: { ...report, fileSize: 1 },
        },
      ],
    };
    for (const input of [
      { items: [] },
      { ...valid, items: [valid.items[0]] },
      {
        ...valid,
        items: [{ ...valid.items[0], ordinal: 2 }, valid.items[1]],
      },
      {
        ...valid,
        items: [{ ...valid.items[0], fileName: "../one.bin" }, valid.items[1]],
      },
      {
        ...valid,
        items: [
          {
            ...valid.items[0],
            report: { ...report, consistency: "trusted" },
          },
          valid.items[1],
        ],
      },
      {
        ...valid,
        items: [{ ...valid.items[0], status: "failed" }, valid.items[1]],
      },
      {
        ...valid,
        items: [
          {
            ...valid.items[0],
            status: "failed",
            report: undefined,
            errorCode: "bad-code",
          },
          valid.items[1],
        ],
      },
      {
        items: [
          {
            ...valid.items[0],
            byteLength: maximumFileTypeBatchInputBytes,
            report: {
              ...report,
              fileSize: maximumFileTypeBatchInputBytes,
            },
          },
          valid.items[1],
        ],
      },
    ]) {
      expect(createFileTypeBatchManifest(input as never).ok).toBe(false);
    }
  });
});
