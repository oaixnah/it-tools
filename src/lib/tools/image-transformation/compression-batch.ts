import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  browserRasterImageBatchArchiveRuntime,
  executeRasterImageBatchArchive,
} from "./batch-archive";
import type {
  ImageCompressionBatchArchiveInput,
  ImageCompressionBatchArchiveResult,
  ImageCompressionBatchArchiveRuntime,
} from "./types";

const definition = {
  archiveKind: "compression",
  resultAdjective: "compressed",
  outputPrefix: "compressed-image",
  archiveFileName: "compressed-images.zip",
} as const;

export function executeImageCompressionBatchArchive(
  outputs: readonly ImageCompressionBatchArchiveInput[],
  runtime: ImageCompressionBatchArchiveRuntime,
): Promise<ToolExecutionResult<ImageCompressionBatchArchiveResult>> {
  return executeRasterImageBatchArchive(outputs, runtime, definition);
}

export const browserImageCompressionBatchArchiveRuntime =
  browserRasterImageBatchArchiveRuntime;
