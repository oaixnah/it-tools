import { diffLines, diffWords, diffWordsWithSpace, type Change } from "diff";

import type {
  TextDiffGranularity,
  TextDiffSegment,
  TextDiffSummary,
} from "./types";

export interface TextSegmentOptions {
  granularity: TextDiffGranularity;
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
  stripTrailingCr: boolean;
  maxEditLength: number;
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

export function summarizeTextSegments(
  segments: TextDiffSegment[],
): TextDiffSummary {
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

export function calculateTextSegments(
  left: string,
  right: string,
  options: TextSegmentOptions,
): TextDiffSegment[] | undefined {
  const abortable = { maxEditLength: options.maxEditLength } as const;
  if (options.granularity === "line") {
    const changes = diffLines(
      normalizeLines(left, options.ignoreCase),
      normalizeLines(right, options.ignoreCase),
      {
        ...abortable,
        ignoreWhitespace: options.ignoreWhitespace,
        stripTrailingCr: options.stripTrailingCr,
        oneChangePerToken: true,
      },
    );
    return changes ? mapLineChanges(changes, left, right) : undefined;
  }

  const changes = options.ignoreWhitespace
    ? diffWords(left, right, {
        ...abortable,
        ignoreCase: options.ignoreCase,
      })
    : diffWordsWithSpace(left, right, {
        ...abortable,
        ignoreCase: options.ignoreCase,
      });
  return changes ? toSegments(changes) : undefined;
}
