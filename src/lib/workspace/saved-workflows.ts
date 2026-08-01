import {
  getTool,
  isToolSlug,
  toolRegistry,
  type RegisteredTool,
  type ToolSlug,
} from "@/lib/tools/registry";
import type { ToolWorkspacePort } from "@/lib/tools/types";
import { areWorkspacePortsCompatible } from "./handoff";

export const savedWorkflowSchemaVersion = 1 as const;
export const savedWorkflowArtifactKind = "it-tools-saved-workflow" as const;
export const savedWorkflowMinimumSteps = 2;
export const savedWorkflowMaximumSteps = 8;
export const savedWorkflowMaximumRecords = 50;
export const savedWorkflowNameMaximumCharacters = 60;
export const savedWorkflowMaximumBytes = 16 * 1024;

export interface SavedWorkflowStep {
  id: string;
  toolSlug: ToolSlug;
}

export interface SavedWorkflowConnection {
  fromStepId: string;
  toStepId: string;
  outputPortId: string;
  inputPortId: string;
}

export interface SavedWorkflow {
  schemaVersion: typeof savedWorkflowSchemaVersion;
  id: string;
  name: string;
  steps: SavedWorkflowStep[];
  connections: SavedWorkflowConnection[];
  createdAt: number;
  updatedAt: number;
}

export interface SavedWorkflowArtifact {
  kind: typeof savedWorkflowArtifactKind;
  schemaVersion: typeof savedWorkflowSchemaVersion;
  name: string;
  steps: Array<{ toolSlug: ToolSlug }>;
  connections: Array<{ outputPortId: string; inputPortId: string }>;
}

export type SavedWorkflowValidationErrorCode =
  | "INVALID_NAME"
  | "INVALID_STEPS"
  | "INCOMPATIBLE_CONNECTION"
  | "INVALID_ARTIFACT"
  | "LIMIT_EXCEEDED";

export interface SavedWorkflowValidationError {
  code: SavedWorkflowValidationErrorCode;
  message: string;
  path: string;
}

export type SavedWorkflowResult<T> =
  { ok: true; value: T } | { ok: false; error: SavedWorkflowValidationError };

function failure(
  code: SavedWorkflowValidationErrorCode,
  message: string,
  path: string,
): SavedWorkflowResult<never> {
  return { ok: false, error: { code, message, path } };
}

function hasExactKeys(value: object, keys: readonly string[]) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return (
    actual.length === expected.length &&
    actual.every((key, index) => key === expected[index])
  );
}

function serializedBytes(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(
      value,
    )
  );
}

export function normalizeSavedWorkflowName(name: string) {
  return name.trim().replace(/\s+/gu, " ");
}

export function isValidSavedWorkflowName(name: unknown): name is string {
  if (typeof name !== "string") return false;
  const normalized = normalizeSavedWorkflowName(name);
  const hasControlCharacter = Array.from(normalized).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint <= 31 || codePoint === 127;
  });
  return (
    normalized.length > 0 &&
    normalized.length <= savedWorkflowNameMaximumCharacters &&
    !hasControlCharacter
  );
}

export function getPrimaryWorkflowInputPort(
  tool: RegisteredTool,
): ToolWorkspacePort | undefined {
  return tool.workspace.ports.find(
    (port) =>
      port.primary && port.direction === "input" && port.kind === "text",
  );
}

export function getPrimaryWorkflowOutputPort(
  tool: RegisteredTool,
): ToolWorkspacePort | undefined {
  return tool.workspace.ports.find(
    (port) =>
      port.primary && port.direction === "output" && port.kind === "text",
  );
}

export function getWorkflowStarterTools() {
  return toolRegistry.filter((tool) => getPrimaryWorkflowOutputPort(tool));
}

export function getCompatibleWorkflowTargets(sourceToolSlug: ToolSlug) {
  const source = getTool(sourceToolSlug);
  const output = source ? getPrimaryWorkflowOutputPort(source) : undefined;
  if (!source || !output) return [];
  return toolRegistry.filter((target) => {
    if (target.slug === source.slug) return false;
    const input = getPrimaryWorkflowInputPort(target);
    return Boolean(input && areWorkspacePortsCompatible(output, input));
  });
}

export function getSavedWorkflowToolSlugs(workflow: SavedWorkflow) {
  return workflow.steps.map((step) => step.toolSlug);
}

function validateWorkflowShape(
  value: unknown,
): SavedWorkflowResult<SavedWorkflow> {
  if (!value || typeof value !== "object") {
    return failure(
      "INVALID_ARTIFACT",
      "Workflow must be an object.",
      "workflow",
    );
  }
  if (
    !hasExactKeys(value, [
      "schemaVersion",
      "id",
      "name",
      "steps",
      "connections",
      "createdAt",
      "updatedAt",
    ])
  ) {
    return failure(
      "INVALID_ARTIFACT",
      "Workflow contains missing or unsupported fields.",
      "workflow",
    );
  }
  const workflow = value as Partial<SavedWorkflow>;
  if (workflow.schemaVersion !== savedWorkflowSchemaVersion) {
    return failure(
      "INVALID_ARTIFACT",
      "Workflow schema version is unsupported.",
      "schemaVersion",
    );
  }
  if (!isUuid(workflow.id)) {
    return failure("INVALID_ARTIFACT", "Workflow ID must be a UUID.", "id");
  }
  if (!isValidSavedWorkflowName(workflow.name)) {
    return failure(
      "INVALID_NAME",
      `Workflow name must contain 1–${savedWorkflowNameMaximumCharacters} characters without control characters.`,
      "name",
    );
  }
  if (
    !Number.isSafeInteger(workflow.createdAt) ||
    !Number.isSafeInteger(workflow.updatedAt) ||
    workflow.createdAt! < 0 ||
    workflow.updatedAt! < workflow.createdAt!
  ) {
    return failure(
      "INVALID_ARTIFACT",
      "Workflow timestamps are invalid.",
      "updatedAt",
    );
  }
  if (
    !Array.isArray(workflow.steps) ||
    workflow.steps.length < savedWorkflowMinimumSteps ||
    workflow.steps.length > savedWorkflowMaximumSteps
  ) {
    return failure(
      "INVALID_STEPS",
      `Workflow must contain ${savedWorkflowMinimumSteps}–${savedWorkflowMaximumSteps} steps.`,
      "steps",
    );
  }

  const stepIds = new Set<string>();
  for (const [index, step] of workflow.steps.entries()) {
    if (
      !step ||
      typeof step !== "object" ||
      !hasExactKeys(step, ["id", "toolSlug"]) ||
      !isUuid(step.id) ||
      stepIds.has(step.id) ||
      typeof step.toolSlug !== "string" ||
      !isToolSlug(step.toolSlug)
    ) {
      return failure(
        "INVALID_STEPS",
        "Every workflow step must have a unique UUID and registered tool slug.",
        `steps.${index}`,
      );
    }
    stepIds.add(step.id);
  }

  if (
    !Array.isArray(workflow.connections) ||
    workflow.connections.length !== workflow.steps.length - 1
  ) {
    return failure(
      "INCOMPATIBLE_CONNECTION",
      "A linear workflow must connect every adjacent step exactly once.",
      "connections",
    );
  }
  for (const [index, connection] of workflow.connections.entries()) {
    if (
      !connection ||
      typeof connection !== "object" ||
      !hasExactKeys(connection, [
        "fromStepId",
        "toStepId",
        "outputPortId",
        "inputPortId",
      ])
    ) {
      return failure(
        "INCOMPATIBLE_CONNECTION",
        "Workflow connection fields are invalid.",
        `connections.${index}`,
      );
    }
    const sourceStep = workflow.steps[index]!;
    const targetStep = workflow.steps[index + 1]!;
    if (
      connection.fromStepId !== sourceStep.id ||
      connection.toStepId !== targetStep.id
    ) {
      return failure(
        "INCOMPATIBLE_CONNECTION",
        "Workflow connections must follow step order.",
        `connections.${index}`,
      );
    }
    const source = getTool(sourceStep.toolSlug)!;
    const target = getTool(targetStep.toolSlug)!;
    const output = source.workspace.ports.find(
      (port) =>
        port.id === connection.outputPortId &&
        port.primary &&
        port.direction === "output" &&
        port.kind === "text",
    );
    const input = target.workspace.ports.find(
      (port) =>
        port.id === connection.inputPortId &&
        port.primary &&
        port.direction === "input" &&
        port.kind === "text",
    );
    if (
      !output ||
      !input ||
      source.slug === target.slug ||
      !areWorkspacePortsCompatible(output, input)
    ) {
      return failure(
        "INCOMPATIBLE_CONNECTION",
        "Workflow steps do not use compatible primary text ports.",
        `connections.${index}`,
      );
    }
  }

  const normalized = {
    ...workflow,
    name: normalizeSavedWorkflowName(workflow.name),
  } as SavedWorkflow;
  if (serializedBytes(normalized) > savedWorkflowMaximumBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      "Workflow exceeds the local record size limit.",
      "workflow",
    );
  }
  return { ok: true, value: normalized };
}

export function validateSavedWorkflow(value: unknown) {
  return validateWorkflowShape(value);
}

export function isSavedWorkflow(value: unknown): value is SavedWorkflow {
  return validateWorkflowShape(value).ok;
}

export function createSavedWorkflow(
  name: string,
  toolSlugs: readonly ToolSlug[],
  options: {
    createId?: () => string;
    id?: string;
    createdAt?: number;
    now?: number;
  } = {},
): SavedWorkflowResult<SavedWorkflow> {
  const createId = options.createId ?? (() => crypto.randomUUID());
  const now = options.now ?? Date.now();
  const steps = toolSlugs.map((toolSlug) => ({ id: createId(), toolSlug }));
  const connections: SavedWorkflowConnection[] = [];
  for (let index = 0; index < steps.length - 1; index += 1) {
    const source = getTool(steps[index]!.toolSlug);
    const target = getTool(steps[index + 1]!.toolSlug);
    const output = source ? getPrimaryWorkflowOutputPort(source) : undefined;
    const input = target ? getPrimaryWorkflowInputPort(target) : undefined;
    if (
      !source ||
      !target ||
      source.slug === target.slug ||
      !output ||
      !input ||
      !areWorkspacePortsCompatible(output, input)
    ) {
      return failure(
        "INCOMPATIBLE_CONNECTION",
        "Every adjacent tool must use compatible primary text ports.",
        `steps.${index + 1}`,
      );
    }
    connections.push({
      fromStepId: steps[index]!.id,
      toStepId: steps[index + 1]!.id,
      outputPortId: output.id,
      inputPortId: input.id,
    });
  }
  return validateWorkflowShape({
    schemaVersion: savedWorkflowSchemaVersion,
    id: options.id ?? createId(),
    name,
    steps,
    connections,
    createdAt: options.createdAt ?? now,
    updatedAt: now,
  });
}

export function toSavedWorkflowArtifact(
  workflow: SavedWorkflow,
): SavedWorkflowArtifact {
  return {
    kind: savedWorkflowArtifactKind,
    schemaVersion: savedWorkflowSchemaVersion,
    name: workflow.name,
    steps: workflow.steps.map((step) => ({ toolSlug: step.toolSlug })),
    connections: workflow.connections.map((connection) => ({
      outputPortId: connection.outputPortId,
      inputPortId: connection.inputPortId,
    })),
  };
}

export function serializeSavedWorkflowArtifact(workflow: SavedWorkflow) {
  return `${JSON.stringify(toSavedWorkflowArtifact(workflow), null, 2)}\n`;
}

export function parseSavedWorkflowArtifact(
  serialized: string,
  options: { createId?: () => string; now?: number } = {},
): SavedWorkflowResult<SavedWorkflow> {
  if (
    typeof serialized !== "string" ||
    new TextEncoder().encode(serialized).byteLength > savedWorkflowMaximumBytes
  ) {
    return failure(
      "LIMIT_EXCEEDED",
      "Workflow import exceeds the artifact size limit.",
      "artifact",
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return failure(
      "INVALID_ARTIFACT",
      "Workflow import is not valid JSON.",
      "artifact",
    );
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !hasExactKeys(parsed, [
      "kind",
      "schemaVersion",
      "name",
      "steps",
      "connections",
    ])
  ) {
    return failure(
      "INVALID_ARTIFACT",
      "Workflow import contains missing or unsupported fields.",
      "artifact",
    );
  }
  const artifact = parsed as Partial<SavedWorkflowArtifact>;
  if (
    artifact.kind !== savedWorkflowArtifactKind ||
    artifact.schemaVersion !== savedWorkflowSchemaVersion ||
    !isValidSavedWorkflowName(artifact.name) ||
    !Array.isArray(artifact.steps) ||
    !Array.isArray(artifact.connections) ||
    artifact.steps.some(
      (step) =>
        !step ||
        typeof step !== "object" ||
        !hasExactKeys(step, ["toolSlug"]) ||
        typeof step.toolSlug !== "string" ||
        !isToolSlug(step.toolSlug),
    ) ||
    artifact.connections.some(
      (connection) =>
        !connection ||
        typeof connection !== "object" ||
        !hasExactKeys(connection, ["outputPortId", "inputPortId"]) ||
        typeof connection.outputPortId !== "string" ||
        typeof connection.inputPortId !== "string",
    )
  ) {
    return failure(
      "INVALID_ARTIFACT",
      "Workflow import fields are invalid.",
      "artifact",
    );
  }
  const result = createSavedWorkflow(
    artifact.name,
    artifact.steps.map((step) => step.toolSlug),
    options,
  );
  if (!result.ok) return result;
  if (
    result.value.connections.some(
      (connection, index) =>
        artifact.connections![index]?.outputPortId !==
          connection.outputPortId ||
        artifact.connections![index]?.inputPortId !== connection.inputPortId,
    ) ||
    artifact.connections.length !== result.value.connections.length
  ) {
    return failure(
      "INCOMPATIBLE_CONNECTION",
      "Workflow import port connections do not match the current tool registry.",
      "connections",
    );
  }
  return result;
}
