import {
  createTwoFilesPatch,
  diffLines,
  diffWords,
  diffWordsWithSpace,
  type Change,
} from "diff";
import { validateTextInput } from "@/lib/tools/text/transform";
import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maxDiffEditLength,
  type TextDiffRequest,
  type TextDiffResponse,
  type TextDiffSegment,
} from "./types";

function safeFileName(value: string | undefined, fallback: string) {
  const clean = value
    ?.split(/[\\/]/)
    .pop()
    ?.replace(/[\r\n\t]/g, " ")
    .trim();
  return clean || fallback;
}

function lineTokens(text: string) {
  return text.match(/.*(?:\r\n|\r|\n)|.+$/g) ?? [];
}

function normalizeLines(text: string, ignoreCase: boolean) {
  if (!ignoreCase) return text;
  return lineTokens(text)
    .map((line) => line.toLocaleLowerCase())
    .join("");
}

function mapLineChanges(
  changes: Change[],
  left: string,
  right: string,
): TextDiffSegment[] {
  const leftLines = lineTokens(left);
  const rightLines = lineTokens(right);
  let leftIndex = 0;
  let rightIndex = 0;
  const segments: TextDiffSegment[] = [];
  for (const change of changes) {
    const count = change.count ?? 1;
    for (let index = 0; index < count; index += 1) {
      if (change.added) {
        segments.push({ kind: "added", value: rightLines[rightIndex++] ?? "" });
      } else if (change.removed) {
        segments.push({ kind: "removed", value: leftLines[leftIndex++] ?? "" });
      } else {
        segments.push({ kind: "equal", value: rightLines[rightIndex++] ?? "" });
        leftIndex += 1;
      }
    }
  }
  return segments;
}

function toSegments(changes: Change[]): TextDiffSegment[] {
  return changes.map((change) => ({
    kind: change.added ? "added" : change.removed ? "removed" : "equal",
    value: change.value,
  }));
}

function summarize(segments: TextDiffSegment[]) {
  const additions = segments.filter(({ kind }) => kind === "added").length;
  const removals = segments.filter(({ kind }) => kind === "removed").length;
  const changed = Math.min(additions, removals);
  return {
    added: additions - changed,
    removed: removals - changed,
    changed,
    unchanged: segments.filter(({ kind }) => kind === "equal").length,
  };
}

export function executeTextDiff(
  request: TextDiffRequest,
): ToolExecutionResult<TextDiffResponse> {
  const leftValid = validateTextInput(request.left);
  if (!leftValid.ok) return leftValid;
  const rightValid = validateTextInput(request.right);
  if (!rightValid.ok) return rightValid;

  const abortable = { maxEditLength: maxDiffEditLength } as const;
  let changes: Change[] | undefined;
  let segments: TextDiffSegment[];
  if (request.granularity === "line") {
    changes = diffLines(
      normalizeLines(request.left, request.ignoreCase),
      normalizeLines(request.right, request.ignoreCase),
      {
        ...abortable,
        ignoreWhitespace: request.ignoreWhitespace,
        stripTrailingCr: true,
        oneChangePerToken: true,
      },
    );
    if (!changes) return diffLimitError();
    segments = mapLineChanges(changes, request.left, request.right);
  } else {
    changes = request.ignoreWhitespace
      ? diffWords(request.left, request.right, {
          ...abortable,
          ignoreCase: request.ignoreCase,
        })
      : diffWordsWithSpace(request.left, request.right, {
          ...abortable,
          ignoreCase: request.ignoreCase,
        });
    if (!changes) return diffLimitError();
    segments = toSegments(changes);
  }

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
  return { ok: true, value: { segments, summary: summarize(segments), patch } };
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
