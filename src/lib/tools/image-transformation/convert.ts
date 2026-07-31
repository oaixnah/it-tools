import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  imageTransformationFailure,
  inspectRasterImageFile,
  rasterImageExtensionByMime,
  rasterImageMimeByFormat,
  validateDecodedRasterImage,
  validateImageQuality,
} from "./resize";
import {
  imageConversionFormats,
  maximumRasterImageOutputBytes,
  type DecodedRasterImage,
  type ImageConversionOptions,
  type ImageConversionResult,
  type ImageResizeRuntime,
} from "./types";

export async function executeImageConversion(
  file: File,
  options: ImageConversionOptions,
  runtime: ImageResizeRuntime,
): Promise<ToolExecutionResult<ImageConversionResult>> {
  const sourceMime = await inspectRasterImageFile(file);
  if (!sourceMime.ok) return sourceMime;
  if (!imageConversionFormats.includes(options.outputFormat))
    return imageTransformationFailure(
      "UNSUPPORTED_VALUE",
      "Select PNG, JPEG, or WebP output.",
      "outputFormat",
    );
  const outputMimeType = rasterImageMimeByFormat[options.outputFormat];
  if (outputMimeType === sourceMime.value)
    return imageTransformationFailure(
      "INVALID_INPUT",
      "The output format must differ from the detected source format.",
      "outputFormat",
    );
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
        outputMimeType,
        quality.value,
      );
    } catch {
      return imageTransformationFailure(
        "INTERNAL_ERROR",
        "The browser could not convert the image.",
        "worker",
      );
    }
    if (blob.size === 0 || blob.type !== outputMimeType)
      return imageTransformationFailure(
        "UNSUPPORTED_VALUE",
        "The browser did not produce the requested image format.",
        "outputFormat",
      );
    if (blob.size > maximumRasterImageOutputBytes)
      return imageTransformationFailure(
        "LIMIT_EXCEEDED",
        "The converted image exceeds the 25 MiB output limit.",
        "output",
      );
    return {
      ok: true,
      value: {
        schemaVersion: 1,
        blob,
        sourceMimeType: sourceMime.value,
        outputMimeType,
        width: image.width,
        height: image.height,
        inputBytes: file.size,
        outputBytes: blob.size,
        fileName: `converted-image.${rasterImageExtensionByMime[outputMimeType]}`,
      },
    };
  } finally {
    image.close();
  }
}
