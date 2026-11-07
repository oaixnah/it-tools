import { validateTextInput } from "@/lib/tools/text/transform";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  MergeConflictBlock,
  MergeConflictDocument,
  MergeConflictRequest,
  MergeConflictResolution,
  MergeConflictResponse,
  MergeConflictSegment,
} from "./types";

interface SourceLine {
  content: string;
  raw: string;
  number: number;
}

interface Marker {
  character: "<" | "|" | "=" | ">";
  length: number;
  label: string;
}

type Failure = { ok: false; error: ToolError };

const markerCandidatePattern = /^(?:<{4,}|\|{4,}|={4,}|>{4,})/;

function linesOf(text: string): SourceLine[] {
  const matches = text.match(/.*(?:\r\n|\r|\n)|.+$/g) ?? [];
  return matches.map((raw, index) => ({
    content: raw.replace(/(?:\r\n|\r|\n)$/, ""),
    raw,
    number: index + 1,
  }));
}

function markerOf(content: string): Marker | null {
  const match = content.match(/^([<|=>]{7,})(?:[ \t](.*))?$/);
  if (!match) return null;
  const run = match[1];
  if (!run || new Set(run).size !== 1) return null;
  return {
    character: run[0] as Marker["character"],
    length: run.length,
    label: match[2] ?? "",
  };
}

function failure(message: string, line: number, column = 1): Failure {
  return {
    ok: false,
    error: {
      code: "INVALID_INPUT",
      message,
      location: { line, column },
    },
  };
}

function markerFailure(line: SourceLine, message: string) {
  return failure(message, line.number);
}

function parseConflict(
  lines: SourceLine[],
  openingIndex: number,
  opening: Marker,
  ordinal: number,
):
  | { ok: true; conflict: MergeConflictBlock; nextIndex: number }
  | { ok: false; error: ToolError } {
  const openingLine = lines[openingIndex]!;
  const current: string[] = [];
  const base: string[] = [];
  const incoming: string[] = [];
  let baseLabel: string | undefined;
  let incomingLabel = "";
  let stage: "current" | "base" | "incoming" = "current";

  for (let index = openingIndex + 1; index < lines.length; index += 1) {
    const line = lines[index]!;
    const marker = markerOf(line.content);
    if (!marker) {
      if (markerCandidatePattern.test(line.content)) {
        return markerFailure(line, "Malformed merge conflict marker.");
      }
      (stage === "current" ? current : stage === "base" ? base : incoming).push(
        line.raw,
      );
      continue;
    }
    if (marker.length !== opening.length) {
      return markerFailure(
        line,
        `Conflict marker length must be ${opening.length}.`,
      );
    }
    if (marker.character === "<") {
      return markerFailure(line, "Nested merge conflicts are not supported.");
    }
    if (marker.character === "|") {
      if (stage !== "current") {
        return markerFailure(line, "Unexpected base conflict marker.");
      }
      baseLabel = marker.label;
      stage = "base";
      continue;
    }
    if (marker.character === "=") {
      if (marker.label || stage === "incoming") {
        return markerFailure(line, "Unexpected conflict separator.");
      }
      stage = "incoming";
      continue;
    }
    if (stage !== "incoming") {
      return markerFailure(line, "Conflict is missing its separator.");
    }
    incomingLabel = marker.label;
    const conflict: MergeConflictBlock = {
      id: `conflict-${ordinal}-${openingLine.number}`,
      startLine: openingLine.number,
      endLine: line.number,
      markerLength: opening.length,
      currentLabel: opening.label,
      ...(baseLabel === undefined ? {} : { baseLabel, base: base.join("") }),
      incomingLabel,
      current: current.join(""),
      incoming: incoming.join(""),
    };
    return { ok: true, conflict, nextIndex: index + 1 };
  }

  return failure(
    stage === "current"
      ? "Conflict is missing its separator and closing marker."
      : "Conflict is missing its closing marker.",
    openingLine.number,
  );
}

export function parseMergeConflicts(
  text: string,
  allowEmpty = false,
): ToolExecutionResult<MergeConflictDocument> {
  const valid = validateTextInput(text);
  if (!valid.ok) return valid;
  if (!allowEmpty && text.length === 0) {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", message: "Text is required." },
    };
  }

  const lines = linesOf(text);
  const segments: MergeConflictSegment[] = [];
  const conflicts: MergeConflictBlock[] = [];
  let plainText = "";
  let index = 0;
  while (index < lines.length) {
    const line = lines[index]!;
    const marker = markerOf(line.content);
    if (!marker) {
      if (markerCandidatePattern.test(line.content)) {
        return markerFailure(line, "Malformed merge conflict marker.");
      }
      plainText += line.raw;
      index += 1;
      continue;
    }
    if (marker.character !== "<") {
      return markerFailure(line, "Unexpected merge conflict marker.");
    }
    if (plainText) {
      segments.push({ kind: "text", text: plainText });
      plainText = "";
    }
    const parsed = parseConflict(lines, index, marker, conflicts.length + 1);
    if (!parsed.ok) return parsed;
    conflicts.push(parsed.conflict);
    segments.push({ kind: "conflict", conflict: parsed.conflict });
    index = parsed.nextIndex;
  }
  if (plainText || segments.length === 0) {
    segments.push({ kind: "text", text: plainText });
  }
  return { ok: true, value: { segments, conflicts } };
}

function resolveBlock(
  conflict: MergeConflictBlock,
  resolution: MergeConflictResolution | undefined,
): ToolExecutionResult<string> {
  if (!resolution) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: `Choose a resolution for conflict at line ${conflict.startLine}.`,
        location: { line: conflict.startLine, column: 1 },
      },
    };
  }
  switch (resolution.kind) {
    case "current":
      return { ok: true, value: conflict.current };
    case "base":
      return conflict.base === undefined
        ? {
            ok: false,
            error: {
              code: "INVALID_INPUT",
              message: `Conflict at line ${conflict.startLine} has no base section.`,
              location: { line: conflict.startLine, column: 1 },
            },
          }
        : { ok: true, value: conflict.base };
    case "incoming":
      return { ok: true, value: conflict.incoming };
    case "both-current-first":
      return { ok: true, value: conflict.current + conflict.incoming };
    case "both-incoming-first":
      return { ok: true, value: conflict.incoming + conflict.current };
    case "delete":
      return { ok: true, value: "" };
    case "custom":
      return { ok: true, value: resolution.text ?? "" };
  }
}

export function resolveMergeConflicts(
  document: MergeConflictDocument,
  resolutions: Record<string, MergeConflictResolution>,
): ToolExecutionResult<string> {
  const output: string[] = [];
  for (const segment of document.segments) {
    if (segment.kind === "text") {
      output.push(segment.text);
      continue;
    }
    const resolved = resolveBlock(
      segment.conflict,
      resolutions[segment.conflict.id],
    );
    if (!resolved.ok) return resolved;
    output.push(resolved.value);
  }
  const text = output.join("");
  const valid = validateTextInput(text);
  if (!valid.ok) return valid;
  const reparsed = parseMergeConflicts(text, true);
  if (!reparsed.ok) {
    return {
      ok: false,
      error: {
        ...reparsed.error,
        message: `Resolved output is invalid: ${reparsed.error.message}`,
      },
    };
  }
  if (reparsed.value.conflicts.length > 0) {
    const conflict = reparsed.value.conflicts[0]!;
    return failure(
      "Resolved output still contains merge conflict markers.",
      conflict.startLine,
    );
  }
  return { ok: true, value: text };
}

export function executeMergeConflict(
  request: MergeConflictRequest,
): ToolExecutionResult<MergeConflictResponse> {
  if (request.operation === "parse") {
    const parsed = parseMergeConflicts(request.text);
    return parsed.ok
      ? {
          ok: true,
          value: {
            operation: "parse",
            document: parsed.value,
            conflictCount: parsed.value.conflicts.length,
          },
        }
      : parsed;
  }
  const resolved = resolveMergeConflicts(request.document, request.resolutions);
  return resolved.ok
    ? {
        ok: true,
        value: {
          operation: "resolve",
          text: resolved.value,
          conflictCount: request.document.conflicts.length,
          outputBytes: new TextEncoder().encode(resolved.value).byteLength,
        },
      }
    : resolved;
}
