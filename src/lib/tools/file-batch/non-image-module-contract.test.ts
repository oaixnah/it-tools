import { describe, expect, it } from "vitest";

import {
  fileTypeBatchConcurrency,
  maximumFileTypeBatchInputBytes,
  maximumFileTypeBatchInputBytesPerItem,
  maximumFileTypeBatchItems,
  createFileTypeBatchManifest,
} from "@/lib/tools/file-inspection/file-type-batch";
import { inspectFileType } from "@/lib/tools/file-inspection/transform";
import { maximumMagicBytes } from "@/lib/tools/file-inspection/types";
import {
  createHashBatchManifest,
  hashBatchConcurrency,
  maximumHashBatchInputBytes,
  maximumHashBatchItems,
} from "@/lib/tools/hash-hmac/batch";
import { hashFileByteLimit } from "@/lib/tools/hash-hmac/transform";
import {
  createSriBatchManifest,
  maximumSriBatchInputBytes,
  maximumSriBatchItems,
  sriBatchConcurrency,
} from "@/lib/tools/sri-integrity/batch";
import { toolRegistry } from "@/lib/tools/registry";
import {
  maximumNonImageFileBatchInputBytes,
  maximumNonImageFileBatchItems,
  nonImageFileBatchConcurrency,
} from "./non-image-contract";

function inspectedPng() {
  const result = inspectFileType({
    fileName: "image.png",
    declaredMime: "image/png",
    fileSize: 8,
    head: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value.report;
}

describe("non-image file batch module governance", () => {
  it("shares only count, total-input, and concurrency limits", () => {
    expect([
      maximumHashBatchItems,
      maximumSriBatchItems,
      maximumFileTypeBatchItems,
    ]).toEqual(Array(3).fill(maximumNonImageFileBatchItems));
    expect([
      maximumHashBatchInputBytes,
      maximumSriBatchInputBytes,
      maximumFileTypeBatchInputBytes,
    ]).toEqual(Array(3).fill(maximumNonImageFileBatchInputBytes));
    expect([
      hashBatchConcurrency,
      sriBatchConcurrency,
      fileTypeBatchConcurrency,
    ]).toEqual(Array(3).fill(nonImageFileBatchConcurrency));

    expect(hashFileByteLimit).toBe(50 * 1024 * 1024);
    expect(maximumFileTypeBatchInputBytesPerItem).toBe(100 * 1024 * 1024);
    expect(maximumMagicBytes).toBe(64 * 1024);
  });

  it("preserves each version-one schema and fixed artifact name", () => {
    const hash = createHashBatchManifest({
      mode: "hash",
      algorithm: "SHA-256",
      outputEncoding: "hex",
      items: [
        {
          ordinal: 1,
          fileName: "first.bin",
          byteLength: 5,
          status: "succeeded",
          digest: "digest-one",
        },
        {
          ordinal: 2,
          fileName: "second.bin",
          byteLength: 7,
          status: "failed",
          errorCode: "INTERNAL_ERROR",
        },
      ],
    });
    const sri = createSriBatchManifest({
      algorithms: ["sha512", "sha256"],
      items: [
        {
          ordinal: 1,
          fileName: "first.js",
          byteLength: 5,
          status: "succeeded",
          metadata: "sha256-value sha512-value",
        },
        {
          ordinal: 2,
          fileName: "second.js",
          byteLength: 7,
          status: "cancelled",
          errorCode: "CANCELLED",
        },
      ],
    });
    const fileType = createFileTypeBatchManifest({
      items: [
        {
          ordinal: 1,
          fileName: "image.png",
          byteLength: 8,
          status: "succeeded",
          report: inspectedPng(),
        },
        {
          ordinal: 2,
          fileName: "unknown.bin",
          byteLength: 4,
          status: "failed",
          errorCode: "INTERNAL_ERROR",
        },
      ],
    });
    expect(hash.ok && hash.value.downloadName).toBe(
      "it-tools-hash-batch-sha-256.json",
    );
    expect(sri.ok && sri.value.downloadName).toBe("it-tools-sri-batch.json");
    expect(fileType.ok && fileType.value.downloadName).toBe(
      "it-tools-file-type-batch.json",
    );
    if (!hash.ok || !sri.ok || !fileType.ok) throw new Error("bad fixture");

    expect(Object.keys(hash.value.manifest)).toEqual([
      "schemaVersion",
      "mode",
      "algorithm",
      "outputEncoding",
      "summary",
      "duplicateCandidates",
      "items",
    ]);
    expect(Object.keys(sri.value.manifest)).toEqual([
      "schemaVersion",
      "mode",
      "algorithms",
      "summary",
      "items",
    ]);
    expect(sri.value.manifest.algorithms).toEqual(["sha256", "sha512"]);
    expect(Object.keys(fileType.value.manifest)).toEqual([
      "schemaVersion",
      "task",
      "summary",
      "items",
    ]);
    expect(fileType.value.manifest.summary.consistencyCounts).toEqual({
      matched: 1,
      conflict: 0,
      "magic-only": 0,
      unverified: 0,
      ambiguous: 0,
      unknown: 0,
    });
    for (const artifact of [hash.value, sri.value, fileType.value]) {
      expect(artifact.text.endsWith("\n")).toBe(true);
      expect(artifact.manifest.summary).toMatchObject({
        total: 2,
        succeeded: 1,
        inputBytes: 12,
      });
    }
  });

  it("keeps all three adopters local, secret, offline, and zero-retention", () => {
    for (const slug of ["hash-hmac", "sri-integrity", "file-type-inspector"]) {
      const tool = toolRegistry.find((candidate) => candidate.slug === slug);
      expect(tool).toMatchObject({
        slug,
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
      });
      expect(tool?.capabilities).toEqual(
        expect.arrayContaining([
          "offline",
          "file-input",
          "file-output",
          "progress",
          "cancel",
        ]),
      );
    }
  });
});
