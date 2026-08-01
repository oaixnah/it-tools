import { describe, expect, it } from "vitest";

import { createSavedWorkflow } from "./saved-workflows";
import {
  advanceSavedWorkflowRun,
  createSavedWorkflowRun,
  createSavedWorkflowRunLaunchHash,
  getSavedWorkflowRunCurrentConnection,
  getSavedWorkflowRunCurrentStep,
  getSavedWorkflowRunNextStep,
  parseSavedWorkflowRunLaunchHash,
} from "./saved-workflow-run";

function uuidFactory(seed = 0) {
  let counter = seed;
  return () => {
    counter += 1;
    return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
  };
}

function workflowFixture() {
  const result = createSavedWorkflow(
    "Release formatting",
    ["json-formatter", "yaml-formatter", "xml-formatter"],
    { createId: uuidFactory(), now: 1_800_000_000_000 },
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("saved workflow runs", () => {
  it("creates a content-free in-memory run and advances one step at a time", () => {
    const result = createSavedWorkflowRun(workflowFixture(), {
      createId: uuidFactory(100),
      now: 1_800_000_001_000,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(Object.keys(result.value)).toEqual([
      "schemaVersion",
      "id",
      "workflowId",
      "name",
      "steps",
      "connections",
      "currentStepIndex",
      "startedAt",
    ]);
    expect(getSavedWorkflowRunCurrentStep(result.value)).toEqual({
      index: 0,
      toolSlug: "json-formatter",
    });
    expect(getSavedWorkflowRunNextStep(result.value)).toEqual({
      index: 1,
      toolSlug: "yaml-formatter",
    });
    expect(getSavedWorkflowRunCurrentConnection(result.value)).toEqual({
      outputPortId: "primary-text-output",
      inputPortId: "primary-text",
    });

    const second = advanceSavedWorkflowRun(result.value)!;
    const third = advanceSavedWorkflowRun(second)!;
    expect(getSavedWorkflowRunCurrentStep(third).toolSlug).toBe(
      "xml-formatter",
    );
    expect(getSavedWorkflowRunNextStep(third)).toBeNull();
    expect(advanceSavedWorkflowRun(third)).toBeNull();
  });

  it("uses a transient strict fragment to bridge an offline document navigation", () => {
    const workflow = workflowFixture();
    const hash = createSavedWorkflowRunLaunchHash(workflow);
    expect(hash.startsWith("#it-tools-workflow-run=")).toBe(true);
    expect(hash).not.toContain("Release formatting");

    const parsed = parseSavedWorkflowRunLaunchHash(hash, {
      createId: uuidFactory(200),
      now: 1_800_000_002_000,
    });
    expect(parsed?.ok).toBe(true);
    if (!parsed?.ok) return;
    expect(parsed.value.steps.map((step) => step.toolSlug)).toEqual([
      "json-formatter",
      "yaml-formatter",
      "xml-formatter",
    ]);
    expect(parsed.value.currentStepIndex).toBe(0);
  });

  it("ignores unrelated or malformed fragments and rejects extra artifact fields", () => {
    expect(parseSavedWorkflowRunLaunchHash("#section")).toBeNull();
    expect(
      parseSavedWorkflowRunLaunchHash("#it-tools-workflow-run=%E0%A4%A"),
    ).toBeNull();
    const unsafe = `${createSavedWorkflowRunLaunchHash(workflowFixture())}extra`;
    expect(parseSavedWorkflowRunLaunchHash(unsafe)?.ok).toBe(false);
  });
});
