import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

export const structuredContentLineByteLimit = 75;

export function qrFailure<Output = never>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

export function utf8ByteLength(value: string) {
  return new TextEncoder().encode(value).byteLength;
}

export function hasQrControlCharacter(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0)!;
    return codePoint <= 0x1f || codePoint === 0x7f;
  });
}

export function normalizeStructuredText(value: string) {
  return value.trim().replace(/\r\n?|\n/gu, "\n");
}

export function foldStructuredContentLine(line: string) {
  if (utf8ByteLength(line) <= structuredContentLineByteLimit) return line;

  const chunks: string[] = [];
  let chunk = "";
  let limit = structuredContentLineByteLimit;
  for (const character of line) {
    if (chunk && utf8ByteLength(chunk + character) > limit) {
      chunks.push(chunk);
      chunk = character;
      limit = structuredContentLineByteLimit - 1;
    } else {
      chunk += character;
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks.join("\r\n ");
}

export function remapQrPayloadCapacityFailure<Output>(
  result: ToolExecutionResult<Output>,
): ToolExecutionResult<Output> {
  if (
    !result.ok &&
    result.error.code === "LIMIT_EXCEEDED" &&
    result.error.path === "text"
  ) {
    return {
      ok: false,
      error: { ...result.error, path: "payload" },
    };
  }
  return result;
}
