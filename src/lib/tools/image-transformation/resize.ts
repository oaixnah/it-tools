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

const mimeByOutputFormat = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
} as const;

const extensionByMime: Record<RasterImageMimeType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

function failure<T>(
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

export function resolveImageResizePlan(
  source: RasterImageDimensions,
  options: ImageResizeOptions,
): ToolExecutionResult<ImageResizePlan> {
  if (!validDimension(options.width))
    return failure(
      "INVALID_INPUT",
      `Width must be an integer from 1 to ${maximumRasterImageDimension}.`,
      "width",
    );
  if (!validDimension(options.height))
    return failure(
      "INVALID_INPUT",
      `Height must be an integer from 1 to ${maximumRasterImageDimension}.`,
      "height",
    );
  if (options.mode !== "exact" && options.mode !== "contain")
    return failure("UNSUPPORTED_VALUE", "Select a resize mode.", "mode");
  if (!imageOutputFormats.includes(options.outputFormat))
    return failure(
      "UNSUPPORTED_VALUE",
      "Select source, PNG, JPEG, or WebP output.",
      "outputFormat",
    );
  if (
    !Number.isInteger(options.quality) ||
    options.quality < 1 ||
    options.quality > 100
  )
    return failure(
      "INVALID_INPUT",
      "Quality must be an integer from 1 to 100.",
      "quality",
    );
  if (
    !validDimension(source.width) ||
    !validDimension(source.height) ||
    source.width * source.height > maximumRasterImagePixels
  )
    return failure(
      "LIMIT_EXCEEDED",
      `Decoded images are limited to ${maximumRasterImageDimension} pixels per side and ${maximumRasterImagePixels} total pixels.`,
      "file",
    );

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
    return failure(
      "UNSUPPORTED_VALUE",
      "The file must contain a recognizable PNG, JPEG, or WebP image.",
      "file",
    );
  return { ok: true, value: matches[0] };
}

export async function executeImageResize(
  file: File,
  options: ImageResizeOptions,
  runtime: ImageResizeRuntime,
): Promise<ToolExecutionResult<ImageResizeResult>> {
  if (!(file instanceof Blob) || typeof file.name !== "string")
    return failure("INVALID_INPUT", "Choose an image file.", "file");
  if (file.size === 0)
    return failure("EMPTY_INPUT", "The image file is empty.", "file");
  if (file.size > maximumRasterImageInputBytes)
    return failure(
      "LIMIT_EXCEEDED",
      "The image file exceeds the 25 MiB input limit.",
      "file",
    );

  const inspection = await executeFileTypeInspection(file);
  const sourceMime = detectSourceMime(inspection);
  if (!sourceMime.ok) return sourceMime;

  let image: DecodedRasterImage;
  try {
    image = await runtime.decode(file);
  } catch {
    return failure(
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
        : mimeByOutputFormat[options.outputFormat];
    let blob: Blob;
    try {
      blob = await runtime.render(
        image,
        plan.value,
        outputMimeType,
        options.quality,
      );
    } catch {
      return failure(
        "INTERNAL_ERROR",
        "The browser could not encode the resized image.",
        "worker",
      );
    }
    if (blob.size === 0 || blob.type !== outputMimeType)
      return failure(
        "UNSUPPORTED_VALUE",
        "The browser did not produce the requested image format.",
        "outputFormat",
      );
    if (blob.size > maximumRasterImageOutputBytes)
      return failure(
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
        fileName: `resized-image.${extensionByMime[outputMimeType]}`,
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
