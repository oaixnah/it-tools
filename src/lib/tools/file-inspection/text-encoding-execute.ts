import type { ToolExecutionResult } from "../types";
import { readFileSlice } from "./source";
import {
  maximumEncodingSampleBytes,
  type TextEncodingInspectionResult,
} from "./text-encoding-types";
import { inspectTextEncoding } from "./text-encoding";
import type { SliceableFileSource } from "./types";

export async function executeTextEncodingInspection(
  file: SliceableFileSource,
): Promise<ToolExecutionResult<TextEncodingInspectionResult>> {
  const read = await readFileSlice(
    file,
    0,
    Math.min(file.size, maximumEncodingSampleBytes),
  );
  if (!read.ok) return read;
  return inspectTextEncoding({ fileSize: file.size, sample: read.value });
}
