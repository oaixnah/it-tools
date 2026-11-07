import { describe, expect, it } from "vitest";

import {
  createSavedWorkflow,
  getCompatibleWorkflowTargets,
  getSavedWorkflowToolSlugs,
  getWorkflowStarterTools,
  isSavedWorkflow,
  parseSavedWorkflowArtifact,
  savedWorkflowMaximumBytes,
  serializeSavedWorkflowArtifact,
  toSavedWorkflowArtifact,
  validateSavedWorkflow,
} from "./saved-workflows";

function idFactory(start = 1) {
  let next = start;
  return () => `00000000-0000-4000-8000-${String(next++).padStart(12, "0")}`;
}

function workflow() {
  const result = createSavedWorkflow(
    " JSON to YAML ",
    ["json-formatter", "yaml-formatter"],
    { createId: idFactory(), now: 100 },
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("saved workflow V1 contract", () => {
  it("discovers only primary text-output starters and compatible next tools", () => {
    const starters = getWorkflowStarterTools().map((tool) => tool.slug);
    expect(starters).toContain("json-formatter");
    expect(starters).not.toContain("image-resizer");
    const targets = getCompatibleWorkflowTargets("json-formatter").map(
      (tool) => tool.slug,
    );
    expect(targets).toContain("yaml-formatter");
    expect(targets).not.toContain("json-formatter");
    expect(targets).not.toContain("image-resizer");
  });

  it("creates a normalized linear workflow with explicit registry ports", () => {
    const created = workflow();
    expect(created).toMatchObject({
      schemaVersion: 1,
      name: "JSON to YAML",
      createdAt: 100,
      updatedAt: 100,
    });
    expect(getSavedWorkflowToolSlugs(created)).toEqual([
      "json-formatter",
      "yaml-formatter",
    ]);
    expect(created.connections).toEqual([
      {
        fromStepId: created.steps[0]!.id,
        toStepId: created.steps[1]!.id,
        outputPortId: "primary-text-output",
        inputPortId: "primary-text",
      },
    ]);
    expect(isSavedWorkflow(created)).toBe(true);
  });

  it("rejects invalid names, step counts, same-tool links, and file tools", () => {
    expect(
      createSavedWorkflow(" ", ["json-formatter", "yaml-formatter"], {
        createId: idFactory(),
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_NAME" } });
    expect(
      createSavedWorkflow("Short", ["json-formatter"], {
        createId: idFactory(),
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_STEPS" } });
    expect(
      createSavedWorkflow("Same", ["json-formatter", "json-formatter"], {
        createId: idFactory(),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INCOMPATIBLE_CONNECTION" },
    });
    expect(
      createSavedWorkflow("File", ["json-formatter", "image-resizer"], {
        createId: idFactory(),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INCOMPATIBLE_CONNECTION" },
    });
  });

  it("rejects hidden fields, reordered links, unknown tools, and oversized records", () => {
    const created = workflow();
    expect(
      validateSavedWorkflow({ ...created, input: "must never persist" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_ARTIFACT" },
    });
    expect(
      validateSavedWorkflow({
        ...created,
        connections: [
          { ...created.connections[0], toStepId: created.steps[0]!.id },
        ],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INCOMPATIBLE_CONNECTION" },
    });
    expect(
      validateSavedWorkflow({
        ...created,
        steps: [
          created.steps[0],
          { ...created.steps[1], toolSlug: "missing-tool" },
        ],
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_STEPS" } });
    expect(
      validateSavedWorkflow({
        ...created,
        name: "x".repeat(savedWorkflowMaximumBytes),
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_NAME" } });
  });

  it("exports configuration without IDs or content and imports with fresh identity", () => {
    const created = workflow();
    const artifact = toSavedWorkflowArtifact(created);
    expect(Object.keys(artifact)).toEqual([
      "kind",
      "schemaVersion",
      "name",
      "steps",
      "connections",
    ]);
    const serialized = serializeSavedWorkflowArtifact(created);
    expect(serialized).not.toContain(created.id);
    expect(serialized).not.toContain(created.steps[0]!.id);
    expect(serialized).not.toContain("toolInput");

    const imported = parseSavedWorkflowArtifact(serialized, {
      createId: idFactory(20),
      now: 200,
    });
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.value.id).not.toBe(created.id);
    expect(imported.value.createdAt).toBe(200);
    expect(getSavedWorkflowToolSlugs(imported.value)).toEqual([
      "json-formatter",
      "yaml-formatter",
    ]);
  });

  it("fails closed for malformed, extra, stale-port, and oversized imports", () => {
    expect(parseSavedWorkflowArtifact("{")).toMatchObject({
      ok: false,
      error: { code: "INVALID_ARTIFACT" },
    });
    const artifact = toSavedWorkflowArtifact(workflow());
    expect(
      parseSavedWorkflowArtifact(JSON.stringify({ ...artifact, input: "x" })),
    ).toMatchObject({ ok: false, error: { code: "INVALID_ARTIFACT" } });
    expect(
      parseSavedWorkflowArtifact(
        JSON.stringify({
          ...artifact,
          connections: [{ ...artifact.connections[0], inputPortId: "old" }],
        }),
        { createId: idFactory() },
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INCOMPATIBLE_CONNECTION" },
    });
    expect(
      parseSavedWorkflowArtifact("x".repeat(savedWorkflowMaximumBytes + 1)),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
  });
});
