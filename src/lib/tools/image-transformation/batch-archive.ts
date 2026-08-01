import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  createImagePackageArchiveBlob,
  createStoredImagePackageZip,
  readImagePackageBlob,
} from "./image-package";
import {
  imageTransformationFailure,
  rasterImageExtensionByMime,
} from "./resize";
import {
  maximumRasterImageBatchItems,
  maximumRasterImageBatchOutputBytes,
  maximumRasterImageOutputBytes,
  rasterImageMimeTypes,
  type RasterImageBatchArchiveEntry,
  type RasterImageBatchArchiveInput,
  type RasterImageBatchArchiveResult,
  type RasterImageBatchArchiveRuntime,
} from "./types";

export interface RasterImageBatchArchiveDefinition<
  FileName extends string = string,
> {
  archiveKind: "resize" | "compression" | "conversion" | "crop";
  resultAdjective: "resized" | "compressed" | "converted" | "cropped";
  outputPrefix:
    "resized-image" | "compressed-image" | "converted-image" | "cropped-image";
  archiveFileName: FileName;
}

export const browserRasterImageBatchArchiveRuntime: RasterImageBatchArchiveRuntime =
  {
    readBlob: readImagePackageBlob,
    createZip: createStoredImagePackageZip,
  };

export async function executeRasterImageBatchArchive<FileName extends string>(
  outputs: readonly RasterImageBatchArchiveInput[],
  runtime: RasterImageBatchArchiveRuntime,
  definition: RasterImageBatchArchiveDefinition<FileName>,
): Promise<ToolExecutionResult<RasterImageBatchArchiveResult<FileName>>> {
  const { archiveFileName, archiveKind, outputPrefix, resultAdjective } =
    definition;
  if (!Array.isArray(outputs) || outputs.length === 0) {
    return imageTransformationFailure(
      "EMPTY_INPUT",
      `Add at least one successful ${resultAdjective} image.`,
      "outputs",
    );
  }
  const archiveOutputs = outputs as readonly RasterImageBatchArchiveInput[];
  if (archiveOutputs.length > maximumRasterImageBatchItems) {
    return imageTransformationFailure(
      "LIMIT_EXCEEDED",
      `A ${archiveKind} archive can contain at most ${maximumRasterImageBatchItems} images.`,
      "outputs",
    );
  }

  const ordinals = new Set<number>();
  let totalBytes = 0;
  for (const [index, output] of archiveOutputs.entries()) {
    const path = `outputs.${index}`;
    if (
      !Number.isSafeInteger(output?.ordinal) ||
      output.ordinal < 1 ||
      output.ordinal > maximumRasterImageBatchItems ||
      ordinals.has(output.ordinal)
    ) {
      return imageTransformationFailure(
        "INVALID_INPUT",
        "Archive ordinals must be unique integers within the batch limit.",
        `${path}.ordinal`,
      );
    }
    ordinals.add(output.ordinal);
    if (!(output.blob instanceof Blob) || output.blob.size === 0) {
      return imageTransformationFailure(
        "INVALID_INPUT",
        "Every archive entry must contain a non-empty Blob.",
        `${path}.blob`,
      );
    }
    if (
      !rasterImageMimeTypes.includes(output.mimeType) ||
      output.blob.type !== output.mimeType
    ) {
      return imageTransformationFailure(
        "INVALID_INPUT",
        "Every archive entry must use a matching PNG, JPEG, or WebP media type.",
        `${path}.mimeType`,
      );
    }
    if (output.blob.size > maximumRasterImageOutputBytes) {
      return imageTransformationFailure(
        "LIMIT_EXCEEDED",
        `A ${resultAdjective} image exceeds the per-item output limit.`,
        `${path}.blob`,
      );
    }
    totalBytes += output.blob.size;
    if (totalBytes > maximumRasterImageBatchOutputBytes) {
      return imageTransformationFailure(
        "LIMIT_EXCEEDED",
        `The ${resultAdjective} images exceed the batch output limit.`,
        "outputs",
      );
    }
  }

  const files: Record<string, Uint8Array> = Object.create(null);
  const entries: RasterImageBatchArchiveEntry[] = [];
  try {
    for (const output of [...archiveOutputs].sort(
      (left, right) => left.ordinal - right.ordinal,
    )) {
      const bytes = await runtime.readBlob(output.blob);
      if (bytes.byteLength !== output.blob.size) {
        return imageTransformationFailure(
          "INTERNAL_ERROR",
          `A ${resultAdjective} image could not be read completely.`,
          "outputs",
        );
      }
      const fileName = `${outputPrefix}-${String(output.ordinal).padStart(3, "0")}.${rasterImageExtensionByMime[output.mimeType]}`;
      files[fileName] = bytes;
      entries.push({
        ordinal: output.ordinal,
        fileName,
        mimeType: output.mimeType,
        bytes: bytes.byteLength,
      });
    }
    const archive = runtime.createZip(files);
    if (
      archive.byteLength === 0 ||
      archive.byteLength > maximumRasterImageBatchOutputBytes
    ) {
      return imageTransformationFailure(
        "LIMIT_EXCEEDED",
        "The ZIP archive exceeds the batch output limit.",
        "archive",
      );
    }
    return {
      ok: true,
      value: {
        schemaVersion: 1,
        blob: createImagePackageArchiveBlob(archive),
        entries,
        outputBytes: archive.byteLength,
        fileName: archiveFileName,
      },
    };
  } catch {
    return imageTransformationFailure(
      "INTERNAL_ERROR",
      `The ${resultAdjective} image ZIP could not be created.`,
      "archive",
    );
  }
}
