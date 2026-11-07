import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  browserRasterImageBatchArchiveRuntime,
  executeRasterImageBatchArchive,
} from "./batch-archive";
import type {
  ImageResizeBatchArchiveInput,
  ImageResizeBatchArchiveResult,
  ImageResizeBatchArchiveRuntime,
} from "./types";

const definition = {
  archiveKind: "resize",
  resultAdjective: "resized",
  outputPrefix: "resized-image",
  archiveFileName: "resized-images.zip",
} as const;

export function executeImageResizeBatchArchive(
  outputs: readonly ImageResizeBatchArchiveInput[],
  runtime: ImageResizeBatchArchiveRuntime,
): Promise<ToolExecutionResult<ImageResizeBatchArchiveResult>> {
  return executeRasterImageBatchArchive(outputs, runtime, definition);
}

export const browserImageResizeBatchArchiveRuntime =
  browserRasterImageBatchArchiveRuntime;
