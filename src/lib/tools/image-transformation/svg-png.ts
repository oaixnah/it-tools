import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumRasterImageDimension,
  maximumRasterImageOutputBytes,
  maximumRasterImagePixels,
  type SvgPngResult,
  type SvgPngRuntime,
} from "./types";
import { imageTransformationFailure } from "./resize";

export async function executeSvgPng(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  runtime: SvgPngRuntime,
): Promise<ToolExecutionResult<SvgPngResult>> {
  if (
    !bitmap ||
    typeof bitmap.width !== "number" ||
    typeof bitmap.height !== "number"
  ) {
    bitmap?.close();
    return imageTransformationFailure(
      "INVALID_INPUT",
      "A decoded sanitized SVG bitmap is required.",
      "bitmap",
    );
  }
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > maximumRasterImageDimension ||
    height > maximumRasterImageDimension ||
    width * height > maximumRasterImagePixels
  ) {
    bitmap.close();
    return imageTransformationFailure(
      "LIMIT_EXCEEDED",
      "PNG dimensions exceed the safe raster limits.",
      "dimensions",
    );
  }
  try {
    const blob = await runtime.render(bitmap, width, height);
    if (blob.type !== "image/png")
      return imageTransformationFailure(
        "UNSUPPORTED_VALUE",
        "The browser did not produce PNG output.",
        "output",
      );
    if (blob.size > maximumRasterImageOutputBytes)
      return imageTransformationFailure(
        "LIMIT_EXCEEDED",
        "The converted PNG exceeds the 25 MiB output limit.",
        "output",
      );
    return {
      ok: true,
      value: {
        schemaVersion: 1,
        blob,
        outputMimeType: "image/png",
        outputWidth: width,
        outputHeight: height,
        outputBytes: blob.size,
        fileName: "converted-svg.png",
      },
    };
  } catch {
    return imageTransformationFailure(
      "INVALID_INPUT",
      "The sanitized SVG bitmap could not be encoded as PNG.",
      "bitmap",
    );
  }
}

export const browserSvgPngRuntime: SvgPngRuntime = {
  async render(bitmap, width, height) {
    try {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("2D canvas is unavailable.");
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.clearRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      return canvas.convertToBlob({ type: "image/png" });
    } finally {
      bitmap.close();
    }
  },
};
