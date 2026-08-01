import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  browserRasterImageBatchArchiveRuntime,
  executeRasterImageBatchArchive,
} from "./batch-archive";
import type {
  ImageCropBatchArchiveInput,
  ImageCropBatchArchiveResult,
  ImageCropBatchArchiveRuntime,
} from "./types";

const definition = {
  archiveKind: "crop",
  resultAdjective: "cropped",
  outputPrefix: "cropped-image",
  archiveFileName: "cropped-images.zip",
} as const;

export function executeImageCropBatchArchive(
  outputs: readonly ImageCropBatchArchiveInput[],
  runtime: ImageCropBatchArchiveRuntime,
): Promise<ToolExecutionResult<ImageCropBatchArchiveResult>> {
  return executeRasterImageBatchArchive(outputs, runtime, definition);
}

export const browserImageCropBatchArchiveRuntime =
  browserRasterImageBatchArchiveRuntime;
