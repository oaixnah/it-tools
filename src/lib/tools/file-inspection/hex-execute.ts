import type { ToolExecutionResult } from "../types";
import { formatHexPage } from "./hex";
import { hexPageBytes, type HexPageResult } from "./hex-types";
import { readFileSlice } from "./source";
import type { SliceableFileSource } from "./types";

export async function executeHexPage(
  file: SliceableFileSource,
  offset: number,
): Promise<ToolExecutionResult<HexPageResult>> {
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    (file.size === 0 && offset !== 0) ||
    (file.size > 0 && offset >= file.size)
  )
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "The offset is outside the selected file.",
        path: "offset",
      },
    };
  const read = await readFileSlice(
    file,
    offset,
    Math.min(hexPageBytes, Math.max(0, file.size - offset)),
  );
  if (!read.ok) return read;
  return formatHexPage({ fileSize: file.size, offset, bytes: read.value });
}
