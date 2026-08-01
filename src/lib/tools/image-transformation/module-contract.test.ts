import { describe, expect, it } from "vitest";

import { getTool, hasToolCapability } from "../registry";
import {
  imageConversionFormats,
  imageCompressionBatchConcurrency,
  imageOutputFormats,
  imageTransformationWorkerTimeoutMs,
  imageTransformationWorkerUrl,
  maximumRasterImageDimension,
  maximumImageCompressionBatchInputBytes,
  maximumImageCompressionBatchItems,
  maximumImageCompressionBatchOutputBytes,
  maximumRasterImageBatchInputBytes,
  maximumRasterImageBatchItems,
  maximumRasterImageBatchOutputBytes,
  maximumRasterImageInputBytes,
  maximumRasterImageOutputBytes,
  maximumRasterImagePixels,
  rasterImageMimeTypes,
  rasterImageBatchConcurrency,
} from "./types";

const imageToolSlugs = [
  "image-resizer",
  "image-compressor",
  "image-format-converter",
  "image-crop-rotate",
] as const;

describe("local raster image module contract", () => {
  it("locks shared formats, limits, timeout, and one worker resource", () => {
    expect(rasterImageMimeTypes).toEqual([
      "image/png",
      "image/jpeg",
      "image/webp",
    ]);
    expect(imageOutputFormats).toEqual(["source", "png", "jpeg", "webp"]);
    expect(imageConversionFormats).toEqual(["png", "jpeg", "webp"]);
    expect({
      input: maximumRasterImageInputBytes,
      output: maximumRasterImageOutputBytes,
      pixels: maximumRasterImagePixels,
      dimension: maximumRasterImageDimension,
      timeout: imageTransformationWorkerTimeoutMs,
      worker: imageTransformationWorkerUrl,
      batchItems: maximumImageCompressionBatchItems,
      batchInput: maximumImageCompressionBatchInputBytes,
      batchOutput: maximumImageCompressionBatchOutputBytes,
      batchConcurrency: imageCompressionBatchConcurrency,
      sharedBatchItems: maximumRasterImageBatchItems,
      sharedBatchInput: maximumRasterImageBatchInputBytes,
      sharedBatchOutput: maximumRasterImageBatchOutputBytes,
      sharedBatchConcurrency: rasterImageBatchConcurrency,
    }).toEqual({
      input: 25 * 1024 * 1024,
      output: 25 * 1024 * 1024,
      pixels: 40_000_000,
      dimension: 8192,
      timeout: 30_000,
      worker: "/workers/image-transformation.worker.js",
      batchItems: 100,
      batchInput: 100 * 1024 * 1024,
      batchOutput: 100 * 1024 * 1024,
      batchConcurrency: 2,
      sharedBatchItems: 100,
      sharedBatchInput: 100 * 1024 * 1024,
      sharedBatchOutput: 100 * 1024 * 1024,
      sharedBatchConcurrency: 2,
    });
  });

  it("keeps every image tool secret, local, file-only, cancellable, and memory-only", () => {
    for (const slug of imageToolSlugs) {
      const tool = getTool(slug)!;
      expect(tool).toMatchObject({
        category: "image-design",
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
        inputTypes: ["file"],
        outputTypes: ["file"],
        capabilities:
          slug === "image-compressor" ||
          slug === "image-resizer" ||
          slug === "image-format-converter"
            ? ["offline", "file-input", "file-output", "progress", "cancel"]
            : ["offline", "file-input", "file-output", "cancel"],
        workspace: { persistence: "disabled" },
      });
      expect(tool.workspace.ports).toEqual([
        expect.objectContaining({
          id: "primary-file",
          direction: "input",
          kind: "file",
          mediaTypes: ["image/png", "image/jpeg", "image/webp"],
          maxBytes: maximumRasterImageInputBytes,
          primary: true,
        }),
        expect.objectContaining({
          id: "primary-file-output",
          direction: "output",
          kind: "file",
          mediaTypes: ["image/png", "image/jpeg", "image/webp"],
          maxBytes: maximumRasterImageOutputBytes,
          primary: true,
        }),
      ]);
      expect(hasToolCapability(tool, "history")).toBe(false);
    }
  });

  it("keeps all four tools mutually related without external module links", () => {
    for (const slug of imageToolSlugs) {
      expect(new Set(getTool(slug)!.relatedTools)).toEqual(
        new Set(imageToolSlugs.filter((candidate) => candidate !== slug)),
      );
    }
  });
});
