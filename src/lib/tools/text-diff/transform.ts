import { createTwoFilesPatch } from "diff";
import { validateTextInput } from "@/lib/tools/text/transform";
import type { ToolExecutionResult } from "@/lib/tools/types";
import { calculateTextSegments, summarizeTextSegments } from "./shared";
import {
  maxDiffEditLength,
  type TextDiffRequest,
  type TextDiffResponse,
} from "./types";

function safeFileName(value: string | undefined, fallback: string) {
  const clean = value
    ?.split(/[\\/]/)
    .pop()
    ?.replace(/[\r\n\t]/g, " ")
    .trim();
  return clean || fallback;
}

export function executeTextDiff(
  request: TextDiffRequest,
): ToolExecutionResult<TextDiffResponse> {
  const leftValid = validateTextInput(request.left);
  if (!leftValid.ok) return leftValid;
  const rightValid = validateTextInput(request.right);
  if (!rightValid.ok) return rightValid;

  const segments = calculateTextSegments(request.left, request.right, {
    granularity: request.granularity,
    ignoreWhitespace: request.ignoreWhitespace,
    ignoreCase: request.ignoreCase,
    stripTrailingCr: true,
    maxEditLength: maxDiffEditLength,
  });
  if (!segments) return diffLimitError();

  const patch = createTwoFilesPatch(
    safeFileName(request.leftFileName, "old.txt"),
    safeFileName(request.rightFileName, "new.txt"),
    request.left,
    request.right,
    undefined,
    undefined,
    { maxEditLength: maxDiffEditLength },
  );
  if (patch === undefined) return diffLimitError();
  return {
    ok: true,
    value: { segments, summary: summarizeTextSegments(segments), patch },
  };
}

function diffLimitError(): ToolExecutionResult<TextDiffResponse> {
  return {
    ok: false,
    error: {
      code: "LIMIT_EXCEEDED",
      message: "The difference is too complex to calculate safely.",
    },
  };
}
