import { executeFileTypeInspection } from "@/lib/tools/file-inspection/execute";
import type { FileTypeId } from "@/lib/tools/file-inspection/types";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import {
  imageOutputFormats,
  maximumRasterImageDimension,
  maximumRasterImageInputBytes,
  maximumRasterImageOutputBytes,
  maximumRasterImagePixels,
  type DecodedRasterImage,
  type ImageResizeOptions,
  type ImageResizePlan,
  type ImageResizeResult,
  type ImageResizeRuntime,
  type RasterImageDimensions,
  type RasterImageMimeType,
} from "./types";

const mimeByTypeId: Partial<Record<FileTypeId, RasterImageMimeType>> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export const rasterImageMimeByFormat = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
} as const;

export const rasterImageExtensionByMime: Record<RasterImageMimeType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export function imageTransformationFailure<T>(
  code: ToolError["code"],
  message: string,
  path?: string,
): ToolExecutionResult<T> {
  return { ok: false, error: { code, message, path } };
}

function validDimension(value: number) {
  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= maximumRasterImageDimension
  );
}

export function validateImageQuality(
  quality: number,
): ToolExecutionResult<number> {
  if (!Number.isInteger(quality) || quality < 1 || quality > 100)
    return imageTransformationFailure(
      "INVALID_INPUT",
      "Quality must be an integer from 1 to 100.",
      "quality",
    );
  return { ok: true, value: quality };
}

export function validateDecodedRasterImage(
  source: RasterImageDimensions,
): ToolExecutionResult<RasterImageDimensions> {
  if (
    !validDimension(source.width) ||
    !validDimension(source.height) ||
    source.width * source.height > maximumRasterImagePixels
  )
    return imageTransformationFailure(
      "LIMIT_EXCEEDED",
      `Decoded images are limited to ${maximumRasterImageDimension} pixels per side and ${maximumRasterImagePixels} total pixels.`,
      "file",
    );
  return { ok: true, value: source };
}

export function resolveImageResizePlan(
  source: RasterImageDimensions,
  options: ImageResizeOptions,
): ToolExecutionResult<ImageResizePlan> {
  if (!validDimension(options.width))
    return imageTransformationFailure(
      "INVALID_INPUT",
      `Width must be an integer from 1 to ${maximumRasterImageDimension}.`,
      "width",
    );
  if (!validDimension(options.height))
    return imageTransformationFailure(
      "INVALID_INPUT",
      `Height must be an integer from 1 to ${maximumRasterImageDimension}.`,
      "height",
    );
  if (options.mode !== "exact" && options.mode !== "contain")
    return imageTransformationFailure(
      "UNSUPPORTED_VALUE",
      "Select a resize mode.",
      "mode",
    );
  if (!imageOutputFormats.includes(options.outputFormat))
    return imageTransformationFailure(
      "UNSUPPORTED_VALUE",
      "Select source, PNG, JPEG, or WebP output.",
      "outputFormat",
    );
  const quality = validateImageQuality(options.quality);
  if (!quality.ok) return quality;
  const dimensions = validateDecodedRasterImage(source);
  if (!dimensions.ok) return dimensions;

  if (options.mode === "exact")
    return {
      ok: true,
      value: { width: options.width, height: options.height, mode: "exact" },
    };

  const scale = Math.min(
    options.width / source.width,
    options.height / source.height,
  );
  return {
    ok: true,
    value: {
      width: Math.max(1, Math.round(source.width * scale)),
      height: Math.max(1, Math.round(source.height * scale)),
      mode: "contain",
    },
  };
}

function detectSourceMime(
  inspection: Awaited<ReturnType<typeof executeFileTypeInspection>>,
): ToolExecutionResult<RasterImageMimeType> {
  if (!inspection.ok) return inspection;
  const matches = [
    ...new Set(
      inspection.value.report.magic.matches
        .map((match) => mimeByTypeId[match.typeId])
        .filter((mime): mime is RasterImageMimeType => Boolean(mime)),
    ),
  ];
  if (matches.length !== 1)
    return imageTransformationFailure(
      "UNSUPPORTED_VALUE",
      "The file must contain a recognizable PNG, JPEG, or WebP image.",
      "file",
    );
  return { ok: true, value: matches[0] };
}

export async function inspectRasterImageFile(
  file: File,
): Promise<ToolExecutionResult<RasterImageMimeType>> {
  if (!(file instanceof Blob) || typeof file.name !== "string")
    return imageTransformationFailure(
      "INVALID_INPUT",
      "Choose an image file.",
      "file",
    );
  if (file.size === 0)
    return imageTransformationFailure(
      "EMPTY_INPUT",
      "The image file is empty.",
      "file",
    );
  if (file.size > maximumRasterImageInputBytes)
    return imageTransformationFailure(
      "LIMIT_EXCEEDED",
      "The image file exceeds the 25 MiB input limit.",
      "file",
    );
  return detectSourceMime(await executeFileTypeInspection(file));
}

export async function executeImageResize(
  file: File,
  options: ImageResizeOptions,
  runtime: ImageResizeRuntime,
): Promise<ToolExecutionResult<ImageResizeResult>> {
  const sourceMime = await inspectRasterImageFile(file);
  if (!sourceMime.ok) return sourceMime;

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
    const plan = resolveImageResizePlan(image, options);
    if (!plan.ok) return plan;
    const outputMimeType =
      options.outputFormat === "source"
        ? sourceMime.value
        : rasterImageMimeByFormat[options.outputFormat];
    let blob: Blob;
    try {
      blob = await runtime.render(
        image,
        plan.value,
        outputMimeType,
        options.quality,
      );
    } catch {
      return imageTransformationFailure(
        "INTERNAL_ERROR",
        "The browser could not encode the resized image.",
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
        "The resized image exceeds the 25 MiB output limit.",
        "output",
      );
    return {
      ok: true,
      value: {
        schemaVersion: 1,
        blob,
        sourceMimeType: sourceMime.value,
        sourceWidth: image.width,
        sourceHeight: image.height,
        outputMimeType,
        outputWidth: plan.value.width,
        outputHeight: plan.value.height,
        outputBytes: blob.size,
        fileName: `resized-image.${rasterImageExtensionByMime[outputMimeType]}`,
      },
    };
  } finally {
    image.close();
  }
}

export const browserImageResizeRuntime: ImageResizeRuntime = {
  async decode(file) {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    return {
      width: bitmap.width,
      height: bitmap.height,
      source: bitmap,
      close: () => bitmap.close(),
    };
  },
  async render(image, plan, outputMimeType, quality) {
    const canvas = new OffscreenCanvas(plan.width, plan.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D canvas is unavailable.");
    if (outputMimeType === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, plan.width, plan.height);
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image.source, 0, 0, plan.width, plan.height);
    return canvas.convertToBlob({
      type: outputMimeType,
      quality: quality / 100,
    });
  },
};
