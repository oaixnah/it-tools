import type { ToolExecutionResult } from "../types";
import {
  calculateTextSegments,
  summarizeTextSegments,
} from "../text-diff/shared";
import { maxDiffEditLength } from "../text-diff/types";
import {
  promptDiffMaxUtf8BytesPerSide,
  type PromptDiffRequest,
  type PromptDiffResult,
  type PromptDiffTextMetrics,
} from "./prompt-diff-types";

function normalizeLineEndings(text: string) {
  return text.replace(/\r\n?|\n/gu, "\n");
}

function metrics(text: string): PromptDiffTextMetrics {
  return {
    characters: Array.from(text).length,
    utf8Bytes: new TextEncoder().encode(text).length,
    lines: text.length ? text.split(/\r\n?|\n/gu).length : 0,
  };
}

function inputError(
  code: "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  path: "left" | "right",
): ToolExecutionResult<PromptDiffResult> {
  return { ok: false, error: { code, message, path } };
}

export function executePromptDiff(
  request: PromptDiffRequest,
): ToolExecutionResult<PromptDiffResult> {
  if (!request.left.length && !request.right.length) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter at least one prompt version to compare.",
      },
    };
  }
  for (const [path, text] of [
    ["left", request.left],
    ["right", request.right],
  ] as const) {
    if (text.includes("\0")) {
      return inputError(
        "INVALID_INPUT",
        "Prompt text must not contain null bytes.",
        path,
      );
    }
    if (new TextEncoder().encode(text).length > promptDiffMaxUtf8BytesPerSide) {
      return inputError(
        "LIMIT_EXCEEDED",
        "Each prompt version must not exceed 1 MiB of UTF-8 data.",
        path,
      );
    }
  }

  const left = request.normalizeLineEndings
    ? normalizeLineEndings(request.left)
    : request.left;
  const right = request.normalizeLineEndings
    ? normalizeLineEndings(request.right)
    : request.right;
  const segments = calculateTextSegments(left, right, {
    granularity: request.granularity,
    ignoreWhitespace: request.ignoreWhitespace,
    ignoreCase: false,
    stripTrailingCr: false,
    maxEditLength: maxDiffEditLength,
  });
  if (!segments) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "The prompt difference is too complex to calculate safely.",
      },
    };
  }

  const summary = summarizeTextSegments(segments);
  const leftMetrics = metrics(request.left);
  const rightMetrics = metrics(request.right);
  const options = {
    granularity: request.granularity,
    ignoreWhitespace: request.ignoreWhitespace,
    normalizeLineEndings: request.normalizeLineEndings,
  };
  const reportJson = JSON.stringify(
    {
      version: 1,
      contentIncluded: false,
      summary,
      left: leftMetrics,
      right: rightMetrics,
      options,
    },
    null,
    2,
  );
  return {
    ok: true,
    value: {
      version: 1,
      segments,
      summary,
      left: leftMetrics,
      right: rightMetrics,
      options,
      reportJson,
    },
  };
}
