import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  browserImageResizeRuntime,
  imageTransformationFailure,
  inspectRasterImageFile,
  rasterImageExtensionByMime,
  rasterImageMimeByFormat,
  validateDecodedRasterImage,
  validateImageQuality,
} from "./resize";
import {
  imageOutputFormats,
  maximumRasterImageDimension,
  maximumRasterImageOutputBytes,
  type DecodedRasterImage,
  type ImageCropOptions,
  type ImageCropPlan,
  type ImageCropResult,
  type ImageCropRuntime,
} from "./types";

const rotations = [0, 90, 180, 270] as const;

function validOffset(value: number) {
  return Number.isInteger(value) && value >= 0;
}

function validSize(value: number) {
  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= maximumRasterImageDimension
  );
}

export function resolveImageCropPlan(
  source: { width: number; height: number },
  options: ImageCropOptions,
): ToolExecutionResult<ImageCropPlan> {
  const dimensions = validateDecodedRasterImage(source);
  if (!dimensions.ok) return dimensions;
  if (!validOffset(options.x))
    return imageTransformationFailure(
      "INVALID_INPUT",
      "Crop X must be a non-negative integer.",
      "x",
    );
  if (!validOffset(options.y))
    return imageTransformationFailure(
      "INVALID_INPUT",
      "Crop Y must be a non-negative integer.",
      "y",
    );
  if (!validSize(options.width))
    return imageTransformationFailure(
      "INVALID_INPUT",
      `Crop width must be an integer from 1 to ${maximumRasterImageDimension}.`,
      "width",
    );
  if (!validSize(options.height))
    return imageTransformationFailure(
      "INVALID_INPUT",
      `Crop height must be an integer from 1 to ${maximumRasterImageDimension}.`,
      "height",
    );
  if (options.x + options.width > source.width)
    return imageTransformationFailure(
      "INVALID_INPUT",
      "The crop extends beyond the source width.",
      "width",
    );
  if (options.y + options.height > source.height)
    return imageTransformationFailure(
      "INVALID_INPUT",
      "The crop extends beyond the source height.",
      "height",
    );
  if (!rotations.includes(options.rotation))
    return imageTransformationFailure(
      "UNSUPPORTED_VALUE",
      "Select a clockwise rotation of 0, 90, 180, or 270 degrees.",
      "rotation",
    );
  if (!imageOutputFormats.includes(options.outputFormat))
    return imageTransformationFailure(
      "UNSUPPORTED_VALUE",
      "Select source, PNG, JPEG, or WebP output.",
      "outputFormat",
    );
  const quality = validateImageQuality(options.quality);
  if (!quality.ok) return quality;

  const swapsDimensions = options.rotation === 90 || options.rotation === 270;
  return {
    ok: true,
    value: {
      x: options.x,
      y: options.y,
      width: options.width,
      height: options.height,
      rotation: options.rotation,
      outputWidth: swapsDimensions ? options.height : options.width,
      outputHeight: swapsDimensions ? options.width : options.height,
    },
  };
}

export async function executeImageCrop(
  file: File,
  options: ImageCropOptions,
  runtime: ImageCropRuntime,
): Promise<ToolExecutionResult<ImageCropResult>> {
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
    const plan = resolveImageCropPlan(image, options);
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
        "The browser could not crop and rotate the image.",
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
        "The cropped image exceeds the 25 MiB output limit.",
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
        crop: {
          x: plan.value.x,
          y: plan.value.y,
          width: plan.value.width,
          height: plan.value.height,
        },
        rotation: plan.value.rotation,
        outputWidth: plan.value.outputWidth,
        outputHeight: plan.value.outputHeight,
        outputBytes: blob.size,
        fileName: `cropped-image.${rasterImageExtensionByMime[outputMimeType]}`,
      },
    };
  } finally {
    image.close();
  }
}

export const browserImageCropRuntime: ImageCropRuntime = {
  decode: browserImageResizeRuntime.decode,
  async render(image, plan, outputMimeType, quality) {
    const canvas = new OffscreenCanvas(plan.outputWidth, plan.outputHeight);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D canvas is unavailable.");
    if (outputMimeType === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, plan.outputWidth, plan.outputHeight);
    }
    if (plan.rotation === 90) {
      context.translate(plan.outputWidth, 0);
      context.rotate(Math.PI / 2);
    } else if (plan.rotation === 180) {
      context.translate(plan.outputWidth, plan.outputHeight);
      context.rotate(Math.PI);
    } else if (plan.rotation === 270) {
      context.translate(0, plan.outputHeight);
      context.rotate(-Math.PI / 2);
    }
    context.drawImage(
      image.source,
      plan.x,
      plan.y,
      plan.width,
      plan.height,
      0,
      0,
      plan.width,
      plan.height,
    );
    return canvas.convertToBlob({
      type: outputMimeType,
      quality: quality / 100,
    });
  },
};
