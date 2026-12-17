import { describe, expect, it } from "vitest";

import type { FileBatchSnapshot } from "../file-batch/types";
import {
  collectRasterImageArchiveOutputs,
  createRasterImageBatchArtifactContract,
  numberedRasterImageOutputName,
} from "./batch-artifact";

function snapshotWithOutputs(
  outputs: Array<{ blob: Blob; mediaType: string } | null>,
): FileBatchSnapshot {
  return {
    schemaVersion: 1,
    id: "batch-1",
    status: "completed",
    disposed: false,
    concurrency: 2,
    limits: {
      maximumItems: 100,
      maximumInputBytesPerItem: 25 * 1024 * 1024,
      maximumInputBytesTotal: 100 * 1024 * 1024,
      maximumOutputBytesPerItem: 25 * 1024 * 1024,
      maximumRetainedOutputBytes: 100 * 1024 * 1024,
    },
    items: outputs.map((output, index) => ({
      id: `item-${index + 1}`,
      input: {
        fileName: `source-${index + 1}.png`,
        mediaType: "image/png",
        bytes: 10,
      },
      status: output ? "succeeded" : "failed",
      progress: { phase: "done", completed: 1, total: 1, ratio: 1 },
      output: output
        ? {
            blob: output.blob,
            fileName: `output-${index + 1}.png`,
            mediaType: output.mediaType,
          }
        : null,
      outputReleased: false,
    })),
    summary: {
      queued: 0,
      running: 0,
      succeeded: outputs.filter(Boolean).length,
      failed: outputs.filter((output) => !output).length,
      cancelled: 0,
      settled: outputs.length,
      total: outputs.length,
      inputBytes: outputs.length * 10,
      retainedOutputBytes: outputs.reduce(
        (total, output) => total + (output?.blob.size ?? 0),
        0,
      ),
      progress: 1,
    },
  };
}

describe("raster image batch artifact helpers", () => {
  it("keeps stable numbered download names with and without extensions", () => {
    expect(numberedRasterImageOutputName("photo.webp", 2)).toBe(
      "photo-002.webp",
    );
    expect(numberedRasterImageOutputName("photo", 12)).toBe("photo-012");
  });

  it("keeps original queue ordinals while excluding missing or incompatible outputs", () => {
    const png = new Blob(["png"], { type: "image/png" });
    const webp = new Blob(["webp"], { type: "image/webp" });
    const snapshot = snapshotWithOutputs([
      { blob: png, mediaType: "image/png" },
      null,
      { blob: webp, mediaType: "image/webp" },
      { blob: png, mediaType: "text/plain" },
    ]);
    expect(collectRasterImageArchiveOutputs(snapshot)).toEqual([
      { ordinal: 1, blob: png, mimeType: "image/png" },
      { ordinal: 3, blob: webp, mimeType: "image/webp" },
    ]);
  });

  it("adapts raster archive outputs to the unified artifact contract", () => {
    const png = new Blob(["png"], { type: "image/png" });
    const snapshot = snapshotWithOutputs([
      { blob: png, mediaType: "image/png" },
    ]);
    const contract = createRasterImageBatchArtifactContract<never>();
    expect(contract.kind).toBe("raster-image-archive");
    expect(contract.create({ snapshot, resultAt: () => undefined })).toEqual({
      ok: true,
      value: [{ ordinal: 1, blob: png, mimeType: "image/png" }],
    });
  });
});
