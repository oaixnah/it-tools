import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumGitWorkflowInputBytes,
  maximumGitWorkflowLineBytes,
  maximumGitWorkflowLines,
} from "./types";

export const gitWorkflowTextEncoder = new TextEncoder();

export function failGitWorkflow(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  path?: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

export function isGitWorkflowRecord(
  value: unknown,
): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

export function validateGitWorkflowText(value: unknown, path: string) {
  if (typeof value !== "string")
    return failGitWorkflow("INVALID_INPUT", `${path} must be text.`, path);
  if (value.includes("\0"))
    return failGitWorkflow(
      "INVALID_INPUT",
      `${path} cannot contain NUL bytes.`,
      path,
    );
  const normalized = value.replace(/\r\n?/gu, "\n");
  const lines = normalized.split("\n");
  const oversizedLine = lines.findIndex(
    (line) =>
      gitWorkflowTextEncoder.encode(line).byteLength >
      maximumGitWorkflowLineBytes,
  );
  if (oversizedLine >= 0)
    return failGitWorkflow(
      "LIMIT_EXCEEDED",
      `${path} line ${oversizedLine + 1} cannot exceed 512 bytes.`,
      path,
    );
  return { ok: true as const, value: normalized };
}

export function measureGitWorkflowFields(
  values: readonly string[],
  label: string,
) {
  const input = values.join("\n");
  const inputBytes = gitWorkflowTextEncoder.encode(input).byteLength;
  if (inputBytes > maximumGitWorkflowInputBytes)
    return failGitWorkflow(
      "LIMIT_EXCEEDED",
      `${label} cannot exceed 64 KiB.`,
      "request",
    );
  if (input.split("\n").length > maximumGitWorkflowLines)
    return failGitWorkflow(
      "LIMIT_EXCEEDED",
      `${label} cannot exceed 1,000 lines.`,
      "request",
    );
  return { ok: true as const, value: inputBytes };
}
