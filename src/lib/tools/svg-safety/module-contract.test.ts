import { describe, expect, it } from "vitest";

import {
  imageTransformationWorkerTimeoutMs,
  imageTransformationWorkerUrl,
  maximumRasterImageOutputBytes,
} from "../image-transformation/types";
import { getTool, hasToolCapability } from "../registry";
import { createSvgDataUri } from "./convert";
import { fileNameForMode } from "./format";
import {
  maximumSvgAttributes,
  maximumSvgDepth,
  maximumSvgDiagnostics,
  maximumSvgInputBytes,
  maximumSvgNodes,
  maximumSvgOutputBytes,
  maximumSvgPngOutputBytes,
  maximumSvgRasterDimension,
  maximumSvgRasterPixels,
  svgWorkerTimeoutMs,
} from "./types";

const svgToolSlugs = [
  "svg-sanitizer",
  "svg-formatter-minifier",
  "svg-converter",
] as const;

describe("SVG safe processing module contract", () => {
  it("locks shared text, raster, diagnostics, and worker limits", () => {
    expect({
      input: maximumSvgInputBytes,
      output: maximumSvgOutputBytes,
      nodes: maximumSvgNodes,
      attributes: maximumSvgAttributes,
      depth: maximumSvgDepth,
      diagnostics: maximumSvgDiagnostics,
      dimension: maximumSvgRasterDimension,
      pixels: maximumSvgRasterPixels,
      pngOutput: maximumSvgPngOutputBytes,
      timeout: svgWorkerTimeoutMs,
      worker: imageTransformationWorkerUrl,
    }).toEqual({
      input: 2 * 1024 * 1024,
      output: 4 * 1024 * 1024,
      nodes: 50_000,
      attributes: 200_000,
      depth: 256,
      diagnostics: 10_000,
      dimension: 8192,
      pixels: 40_000_000,
      pngOutput: maximumRasterImageOutputBytes,
      timeout: imageTransformationWorkerTimeoutMs,
      worker: "/workers/image-transformation.worker.js",
    });
  });

  it("locks fixed text artifacts", () => {
    expect(fileNameForMode("pretty")).toBe("formatted.svg");
    expect(fileNameForMode("minified")).toBe("minified.svg");
    const dataUri = createSvgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg"/>',
    );
    expect(dataUri.ok && dataUri.value.artifact.fileName).toBe(
      "svg-data-uri.txt",
    );
  });

  it("keeps all tools secret, local, mutually related, and non-persistent", () => {
    for (const slug of svgToolSlugs) {
      const tool = getTool(slug)!;
      expect(tool).toMatchObject({
        category: "image-design",
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
        inputTypes: ["text", "file"],
        outputTypes: ["text", "file"],
        workspace: { ports: [], persistence: "disabled" },
      });
      expect(hasToolCapability(tool, "history")).toBe(false);
      for (const candidate of svgToolSlugs)
        if (candidate !== slug) expect(tool.relatedTools).toContain(candidate);
    }
  });
});
