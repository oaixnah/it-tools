import type { ToolExecutionResult } from "../types";
import { readFileSlice } from "./source";
import { inspectFileType } from "./transform";
import {
  maximumMagicBytes,
  type FileTypeInspectionResult,
  type SliceableFileSource,
} from "./types";

export async function executeFileTypeInspection(
  file: SliceableFileSource,
): Promise<ToolExecutionResult<FileTypeInspectionResult>> {
  const read = await readFileSlice(
    file,
    0,
    Math.min(file.size, maximumMagicBytes),
  );
  if (!read.ok) return read;
  return inspectFileType({
    fileName: file.name,
    declaredMime: file.type,
    fileSize: file.size,
    head: read.value,
  });
}
