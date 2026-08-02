import type { ToolWorkspacePort } from "@/lib/tools/types";
import { isToolSlug, type ToolSlug } from "@/lib/tools/registry";

export const workspaceHandoffLifetimeMs = 10 * 60 * 1000;
export const maximumWorkspaceFileBytes = 100 * 1024 * 1024;

export type ToolHandoffSource = ToolSlug | "home-discovery";

interface ToolHandoffBase {
  version: 1;
  sourceTool: ToolHandoffSource;
  outputPortId: string;
  createdAt: number;
}

export interface ToolTextHandoff extends ToolHandoffBase {
  text: string;
  format?: string;
}

export interface ToolFileHandoff extends ToolHandoffBase {
  kind: "file";
  file: File;
  mediaType: string;
}

export type ToolHandoff = ToolTextHandoff | ToolFileHandoff;

function hasFreshBase(value: Record<string, unknown>, now: number): boolean {
  return (
    value.version === 1 &&
    typeof value.sourceTool === "string" &&
    (isToolSlug(value.sourceTool) || value.sourceTool === "home-discovery") &&
    typeof value.outputPortId === "string" &&
    value.outputPortId.length > 0 &&
    typeof value.createdAt === "number" &&
    Number.isFinite(value.createdAt) &&
    now >= value.createdAt &&
    now - value.createdAt <= workspaceHandoffLifetimeMs
  );
}

export function isFreshToolTextHandoff(
  value: unknown,
  now = Date.now(),
): value is ToolTextHandoff {
  if (!value || typeof value !== "object") return false;
  const handoff = value as Record<string, unknown>;
  return (
    handoff.kind === undefined &&
    hasFreshBase(handoff, now) &&
    typeof handoff.text === "string" &&
    (handoff.format === undefined || typeof handoff.format === "string")
  );
}

export function isFreshToolFileHandoff(
  value: unknown,
  now = Date.now(),
): value is ToolFileHandoff {
  if (!value || typeof value !== "object") return false;
  const handoff = value as Record<string, unknown>;
  return (
    handoff.kind === "file" &&
    hasFreshBase(handoff, now) &&
    typeof File !== "undefined" &&
    handoff.file instanceof File &&
    handoff.file.size > 0 &&
    handoff.file.size <= maximumWorkspaceFileBytes &&
    handoff.file.name.length > 0 &&
    handoff.file.name.length <= 255 &&
    typeof handoff.mediaType === "string" &&
    handoff.mediaType.length > 0 &&
    handoff.mediaType.length <= 127 &&
    handoff.file.type === handoff.mediaType
  );
}

export function isFreshToolHandoff(
  value: unknown,
  now = Date.now(),
): value is ToolHandoff {
  return (
    isFreshToolTextHandoff(value, now) || isFreshToolFileHandoff(value, now)
  );
}

export function getToolHandoffKind(handoff: ToolHandoff) {
  return "kind" in handoff ? "file" : "text";
}

export function mediaTypeMatches(pattern: string, mediaType: string) {
  const normalizedPattern = pattern.trim().toLowerCase();
  const normalizedType = mediaType.trim().toLowerCase();
  if (normalizedPattern === "*/*") return normalizedType.includes("/");
  if (normalizedPattern.endsWith("/*")) {
    return normalizedType.startsWith(normalizedPattern.slice(0, -1));
  }
  return normalizedPattern === normalizedType;
}

export function areWorkspacePortsCompatible(
  output: ToolWorkspacePort,
  input: ToolWorkspacePort,
) {
  if (output.direction !== "output" || input.direction !== "input") {
    return false;
  }
  if (output.kind !== input.kind) return false;
  if (output.kind === "text") return true;
  const outputTypes = output.mediaTypes ?? [];
  const inputTypes = input.mediaTypes ?? [];
  return outputTypes.some((outputType) =>
    inputTypes.some(
      (inputType) =>
        mediaTypeMatches(outputType, inputType) ||
        mediaTypeMatches(inputType, outputType),
    ),
  );
}

export function fileHandoffMatchesPort(
  handoff: ToolFileHandoff,
  input: ToolWorkspacePort,
) {
  return (
    input.direction === "input" &&
    input.kind === "file" &&
    (input.maxBytes === undefined || handoff.file.size <= input.maxBytes) &&
    (input.mediaTypes ?? []).some((pattern) =>
      mediaTypeMatches(pattern, handoff.mediaType),
    )
  );
}
