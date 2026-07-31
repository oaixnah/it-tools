export const maximumProjectConfigInputBytes = 64 * 1024;
export const maximumProjectConfigOutputBytes = 256 * 1024;
export const maximumProjectConfigCustomLines = 500;
export const maximumProjectConfigLineBytes = 512;

export type ProjectConfigKind =
  "gitignore" | "editorconfig" | "prettier" | "eslint";

export interface GeneratedProjectConfig {
  schemaVersion: 1;
  kind: ProjectConfigKind;
  content: string;
  fileName: string;
  lineCount: number;
  outputBytes: number;
}

export interface ProjectConfigMeasurement {
  lineCount: number;
  outputBytes: number;
}

export function projectConfigFailure(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

export function measureProjectConfigOutput(
  content: string,
  limitMessage: string,
  lineCount = content.trimEnd().split("\n").length,
): ToolExecutionResult<ProjectConfigMeasurement> {
  const outputBytes = new TextEncoder().encode(content).byteLength;
  if (outputBytes > maximumProjectConfigOutputBytes)
    return projectConfigFailure("LIMIT_EXCEEDED", limitMessage, "output");
  return { ok: true, value: { lineCount, outputBytes } };
}
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
