import type { ToolExecutionResult } from "../types";
import { maximumFileSliceBytes, type SliceableFileSource } from "./types";

export async function readFileSlice(
  file: SliceableFileSource,
  offset: number,
  length: number,
): Promise<ToolExecutionResult<Uint8Array>> {
  if (
    !Number.isSafeInteger(file.size) ||
    file.size < 0 ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !Number.isSafeInteger(length) ||
    length < 0
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "File size, offset, and length must be safe integers.",
        path: "file",
      },
    };
  }
  if (length > maximumFileSliceBytes) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "A file slice cannot exceed 1 MiB.",
        path: "length",
      },
    };
  }
  if (offset > file.size) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "The file offset is outside the file.",
        path: "offset",
      },
    };
  }

  const expected = Math.min(length, file.size - offset);
  try {
    const blob = file.slice(offset, offset + expected);
    if (blob.size !== expected) throw new Error("Unexpected slice length.");
    const buffer = await blob.arrayBuffer();
    if (buffer.byteLength !== expected) throw new Error("Short file read.");
    return { ok: true, value: new Uint8Array(buffer) };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "The selected file could not be read.",
        path: "file",
      },
    };
  }
}
