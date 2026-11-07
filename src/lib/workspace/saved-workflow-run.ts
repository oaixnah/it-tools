import type { ToolSlug } from "@/lib/tools/registry";
import {
  parseSavedWorkflowArtifact,
  serializeSavedWorkflowArtifact,
  validateSavedWorkflow,
  type SavedWorkflow,
  type SavedWorkflowConnection,
  type SavedWorkflowResult,
} from "./saved-workflows";

export const savedWorkflowRunSchemaVersion = 1 as const;
export const savedWorkflowRunLaunchPrefix = "#it-tools-workflow-run=";

export interface SavedWorkflowRun {
  schemaVersion: typeof savedWorkflowRunSchemaVersion;
  id: string;
  workflowId: string;
  name: string;
  steps: Array<{ toolSlug: ToolSlug }>;
  connections: Array<
    Pick<SavedWorkflowConnection, "outputPortId" | "inputPortId">
  >;
  currentStepIndex: number;
  startedAt: number;
}

export interface SavedWorkflowRunStep {
  index: number;
  toolSlug: ToolSlug;
}

export function createSavedWorkflowRun(
  workflow: SavedWorkflow,
  options: { createId?: () => string; now?: number } = {},
): SavedWorkflowResult<SavedWorkflowRun> {
  const validated = validateSavedWorkflow(workflow);
  if (!validated.ok) return validated;
  const createId = options.createId ?? (() => crypto.randomUUID());
  return {
    ok: true,
    value: {
      schemaVersion: savedWorkflowRunSchemaVersion,
      id: createId(),
      workflowId: validated.value.id,
      name: validated.value.name,
      steps: validated.value.steps.map((step) => ({
        toolSlug: step.toolSlug,
      })),
      connections: validated.value.connections.map((connection) => ({
        outputPortId: connection.outputPortId,
        inputPortId: connection.inputPortId,
      })),
      currentStepIndex: 0,
      startedAt: options.now ?? Date.now(),
    },
  };
}

export function getSavedWorkflowRunCurrentStep(
  run: SavedWorkflowRun,
): SavedWorkflowRunStep {
  return {
    index: run.currentStepIndex,
    toolSlug: run.steps[run.currentStepIndex]!.toolSlug,
  };
}

export function getSavedWorkflowRunNextStep(
  run: SavedWorkflowRun,
): SavedWorkflowRunStep | null {
  const index = run.currentStepIndex + 1;
  const step = run.steps[index];
  return step ? { index, toolSlug: step.toolSlug } : null;
}

export function getSavedWorkflowRunCurrentConnection(run: SavedWorkflowRun) {
  return run.connections[run.currentStepIndex] ?? null;
}

export function advanceSavedWorkflowRun(run: SavedWorkflowRun) {
  if (!getSavedWorkflowRunNextStep(run)) return null;
  return { ...run, currentStepIndex: run.currentStepIndex + 1 };
}

export function createSavedWorkflowRunLaunchHash(workflow: SavedWorkflow) {
  return `${savedWorkflowRunLaunchPrefix}${encodeURIComponent(
    serializeSavedWorkflowArtifact(workflow),
  )}`;
}

export function parseSavedWorkflowRunLaunchHash(
  hash: string,
  options: { createId?: () => string; now?: number } = {},
): SavedWorkflowResult<SavedWorkflowRun> | null {
  if (!hash.startsWith(savedWorkflowRunLaunchPrefix)) return null;
  let serialized: string;
  try {
    serialized = decodeURIComponent(
      hash.slice(savedWorkflowRunLaunchPrefix.length),
    );
  } catch {
    return null;
  }
  const workflow = parseSavedWorkflowArtifact(serialized, options);
  if (!workflow.ok) return workflow;
  return createSavedWorkflowRun(workflow.value, options);
}
