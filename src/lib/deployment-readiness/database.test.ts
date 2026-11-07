import { describe, expect, it, vi } from "vitest";

import type {
  DeploymentCapabilityId,
  DeploymentConfigurationReport,
} from "./contracts";
import { probeDeploymentReadiness } from "./database";

function configuration(
  states: Partial<
    Record<DeploymentCapabilityId, "disabled" | "ready" | "error">
  >,
): DeploymentConfigurationReport {
  const ids: DeploymentCapabilityId[] = [
    "feedback",
    "auth",
    "billing",
    "workflow-sync",
    "account-lifecycle",
    "account-deletion-worker",
    "automation-api",
    "team-spaces",
  ];
  const capabilities = ids.map((id) => ({
    id,
    state: states[id] ?? ("disabled" as const),
    issues: [],
  }));
  return {
    schemaVersion: 1,
    ok: capabilities.every((entry) => entry.state !== "error"),
    deploymentRegion: "global",
    issues: [],
    capabilities,
  };
}

describe("deployment database readiness", () => {
  it("maps missing relations to the owning migration without exposing data", async () => {
    const query = vi.fn(async (_text: string, values: unknown[]) => {
      const relations = values[0] as string[];
      return {
        rows: relations.map((relation) => ({
          relation,
          present: relation !== "public.automation_run_event",
        })),
      };
    });
    const report = await probeDeploymentReadiness({
      report: configuration({
        feedback: "ready",
        auth: "ready",
        billing: "ready",
        "automation-api": "ready",
      }),
      database: { query },
      checkedAt: 1_000,
    });
    expect(report.checkedAt).toBe("1970-01-01T00:00:01.000Z");
    expect(report.ok).toBe(false);
    expect(
      report.capabilities.find((entry) => entry.id === "automation-api"),
    ).toMatchObject({
      state: "error",
      issues: ["MIGRATION_006_MISSING"],
    });
    expect(
      report.capabilities.find((entry) => entry.id === "auth")?.state,
    ).toBe("ready");
    expect(
      report.capabilities.find((entry) => entry.id === "feedback")?.state,
    ).toBe("ready");
    expect(JSON.stringify(query.mock.calls)).not.toContain("secret");
  });

  it("marks only database-backed ready capabilities unavailable", async () => {
    const report = await probeDeploymentReadiness({
      report: configuration({ feedback: "ready", auth: "ready" }),
      database: null,
      checkedAt: 2_000,
    });
    expect(
      report.capabilities.find((entry) => entry.id === "auth")?.issues,
    ).toEqual(["DATABASE_UNAVAILABLE"]);
    expect(
      report.capabilities.find((entry) => entry.id === "feedback"),
    ).toMatchObject({ state: "ready", issues: [] });
  });

  it("does not touch the database for a feedback-only or local deployment", async () => {
    const query = vi.fn();
    const report = await probeDeploymentReadiness({
      report: configuration({ feedback: "ready" }),
      database: { query },
      checkedAt: 3_000,
    });
    expect(report.ok).toBe(true);
    expect(query).not.toHaveBeenCalled();
  });
});
