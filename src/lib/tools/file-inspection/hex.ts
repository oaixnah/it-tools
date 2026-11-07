import type { ToolExecutionResult } from "../types";
import {
  hexPageBytes,
  hexRowBytes,
  type HexPageInput,
  type HexPageResult,
} from "./hex-types";

function invalidOffset(message: string): ToolExecutionResult<never> {
  return {
    ok: false,
    error: {
      code: "INVALID_INPUT",
      message,
      path: "offset",
    },
  };
}

export function parseHexOffset(
  value: string,
  fileSize: number,
): ToolExecutionResult<number> {
  const normalized = value.trim();
  if (
    !Number.isSafeInteger(fileSize) ||
    fileSize < 0 ||
    !/^(?:0[xX][0-9a-fA-F]+|[0-9]+)$/u.test(normalized)
  )
    return invalidOffset(
      "The offset must be a non-negative safe decimal or 0x hexadecimal integer.",
    );

  const offset = Number(normalized);
  if (!Number.isSafeInteger(offset) || offset < 0)
    return invalidOffset("The offset is outside the safe integer range.");
  if ((fileSize === 0 && offset !== 0) || (fileSize > 0 && offset >= fileSize))
    return invalidOffset("The offset is outside the selected file.");
  return { ok: true, value: offset };
}

function addressWidth(fileSize: number) {
  return Math.max(8, Math.max(0, fileSize - 1).toString(16).length);
}

function byteHex(value: number) {
  return value.toString(16).toUpperCase().padStart(2, "0");
}

function byteAscii(value: number) {
  return value >= 0x20 && value <= 0x7e ? String.fromCharCode(value) : ".";
}

export function formatHexPage(
  input: HexPageInput,
): ToolExecutionResult<HexPageResult> {
  if (
    !Number.isSafeInteger(input.fileSize) ||
    input.fileSize < 0 ||
    !Number.isSafeInteger(input.offset) ||
    input.offset < 0 ||
    input.bytes.length > hexPageBytes
  )
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "File metadata, offset, or page bytes are invalid.",
        path: "file",
      },
    };
  if (
    (input.fileSize === 0 && input.offset !== 0) ||
    (input.fileSize > 0 && input.offset >= input.fileSize)
  )
    return invalidOffset("The offset is outside the selected file.");

  const expectedBytes = Math.min(
    hexPageBytes,
    Math.max(0, input.fileSize - input.offset),
  );
  if (input.bytes.length !== expectedBytes)
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "The Hex page does not match the requested file range.",
        path: "file",
      },
    };

  const width = addressWidth(input.fileSize);
  const rows = [];
  for (let index = 0; index < input.bytes.length; index += hexRowBytes) {
    const rowBytes = [...input.bytes.subarray(index, index + hexRowBytes)];
    const hexBytes = rowBytes.map(byteHex);
    rows.push({
      offset: input.offset + index,
      address: (input.offset + index)
        .toString(16)
        .toUpperCase()
        .padStart(width, "0"),
      hexBytes,
      hexText: hexBytes.join(" "),
      ascii: rowBytes.map(byteAscii).join(""),
    });
  }

  const pageText = rows
    .map(
      (row) =>
        `${row.address}  ${row.hexText.padEnd(hexRowBytes * 3 - 1)}  |${row.ascii.padEnd(hexRowBytes)}|`,
    )
    .join("\n");
  const lastOffset = Math.max(0, input.fileSize - hexPageBytes);
  const hasNext = input.offset + input.bytes.length < input.fileSize;

  return {
    ok: true,
    value: {
      page: {
        fileSize: input.fileSize,
        offset: input.offset,
        readBytes: input.bytes.length,
        pageSize: hexPageBytes,
        addressWidth: width,
        hasPrevious: input.offset > 0,
        hasNext,
        previousOffset:
          input.offset > 0 ? Math.max(0, input.offset - hexPageBytes) : null,
        nextOffset: hasNext ? input.offset + hexPageBytes : null,
        lastOffset,
      },
      rows,
      pageText,
      diagnostics:
        input.fileSize === 0
          ? [{ code: "EMPTY_FILE", severity: "info", path: "file" }]
          : [],
    },
  };
}
