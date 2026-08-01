import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  browserRasterImageBatchArchiveRuntime,
  executeRasterImageBatchArchive,
} from "./batch-archive";
import type {
  ImageConversionBatchArchiveInput,
  ImageConversionBatchArchiveResult,
  ImageConversionBatchArchiveRuntime,
} from "./types";

const definition = {
  archiveKind: "conversion",
  resultAdjective: "converted",
  outputPrefix: "converted-image",
  archiveFileName: "converted-images.zip",
} as const;

export function executeImageConversionBatchArchive(
  outputs: readonly ImageConversionBatchArchiveInput[],
  runtime: ImageConversionBatchArchiveRuntime,
): Promise<ToolExecutionResult<ImageConversionBatchArchiveResult>> {
  return executeRasterImageBatchArchive(outputs, runtime, definition);
}

export const browserImageConversionBatchArchiveRuntime =
  browserRasterImageBatchArchiveRuntime;
