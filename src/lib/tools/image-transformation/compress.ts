import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  imageTransformationFailure,
  inspectRasterImageFile,
  rasterImageExtensionByMime,
  validateDecodedRasterImage,
  validateImageQuality,
} from "./resize";
import {
  maximumRasterImageOutputBytes,
  type DecodedRasterImage,
  type ImageCompressionOptions,
  type ImageCompressionResult,
  type ImageResizeRuntime,
} from "./types";

function roundedPercent(value: number) {
  return Math.round(value * 100) / 100;
}

export async function executeImageCompression(
  file: File,
  options: ImageCompressionOptions,
  runtime: ImageResizeRuntime,
): Promise<ToolExecutionResult<ImageCompressionResult>> {
  const sourceMime = await inspectRasterImageFile(file);
  if (!sourceMime.ok) return sourceMime;
  const quality = validateImageQuality(options.quality);
  if (!quality.ok) return quality;

  let image: DecodedRasterImage;
  try {
    image = await runtime.decode(file);
  } catch {
    return imageTransformationFailure(
      "INVALID_INPUT",
      "The image could not be decoded safely.",
      "file",
    );
  }

  try {
    const dimensions = validateDecodedRasterImage(image);
    if (!dimensions.ok) return dimensions;
    let blob: Blob;
    try {
      blob = await runtime.render(
        image,
        { width: image.width, height: image.height, mode: "exact" },
        sourceMime.value,
        quality.value,
      );
    } catch {
      return imageTransformationFailure(
        "INTERNAL_ERROR",
        "The browser could not re-encode the image.",
        "worker",
      );
    }
    if (blob.size === 0 || blob.type !== sourceMime.value)
      return imageTransformationFailure(
        "UNSUPPORTED_VALUE",
        "The browser did not preserve the source image format.",
        "output",
      );
    if (blob.size > maximumRasterImageOutputBytes)
      return imageTransformationFailure(
        "LIMIT_EXCEEDED",
        "The compressed image exceeds the 25 MiB output limit.",
        "output",
      );

    const sizeChangeBytes = blob.size - file.size;
    return {
      ok: true,
      value: {
        schemaVersion: 1,
        blob,
        mimeType: sourceMime.value,
        width: image.width,
        height: image.height,
        inputBytes: file.size,
        outputBytes: blob.size,
        sizeChangeBytes,
        sizeChangePercent: roundedPercent((sizeChangeBytes / file.size) * 100),
        fileName: `compressed-image.${rasterImageExtensionByMime[sourceMime.value]}`,
      },
    };
  } finally {
    image.close();
  }
}
