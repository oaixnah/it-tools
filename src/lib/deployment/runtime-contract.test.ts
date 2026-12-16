import { describe, expect, it } from "vitest";

import contract from "../../../config/deployment-regions.json";
import {
  deploymentRuntimeAuthProviders,
  deploymentRuntimeBillingProviders,
  deploymentRuntimeCnForbiddenProviders,
  deploymentRuntimeDeletionWorkerProviders,
  deploymentRuntimeFeatureFlags,
  deploymentRuntimeFeedbackProviders,
  deploymentRuntimeProtectedSecrets,
  deploymentRuntimeRegions,
  evaluateDeploymentRuntime,
} from "./runtime-contract.mjs";

const revision = "a".repeat(40);

function environment(overrides: Record<string, string> = {}) {
  return {
    NODE_ENV: "production",
    IT_TOOLS_DEPLOYMENT_REGION: "global",
    IT_TOOLS_PUBLIC_ORIGIN: "https://tools.example.com",
    IT_TOOLS_APP_REVISION: revision,
    IT_TOOLS_PRO_SALES_ENABLED: "false",
    IT_TOOLS_WORKFLOW_SYNC_ENABLED: "false",
    IT_TOOLS_AUTOMATION_API_ENABLED: "false",
    IT_TOOLS_TEAM_SPACES_ENABLED: "false",
    IT_TOOLS_ACCOUNT_LIFECYCLE_ENABLED: "false",
    ...overrides,
  };
}

describe("deployment runtime contract", () => {
  it("accepts an HTTPS global local-only runtime identity", () => {
    expect(evaluateDeploymentRuntime(environment())).toEqual({
      schemaVersion: 1,
      ok: true,
      region: "global",
      origin: "https://tools.example.com",
      revision,
      issues: [],
    });
  });

  it("accepts mainland China only while every server capability is disabled", () => {
    expect(
      evaluateDeploymentRuntime(
        environment({
          IT_TOOLS_DEPLOYMENT_REGION: "cn",
          IT_TOOLS_PUBLIC_ORIGIN: "https://tools.example.cn",
        }),
      ),
    ).toMatchObject({ ok: true, region: "cn", issues: [] });
  });

  it("requires a canonical HTTPS origin and a full immutable revision", () => {
    const report = evaluateDeploymentRuntime(
      environment({
        IT_TOOLS_PUBLIC_ORIGIN: "https://tools.example.com/path",
        IT_TOOLS_APP_REVISION: "short",
      }),
    );
    expect(report.ok).toBe(false);
    expect(report.issues).toEqual([
      "PUBLIC_ORIGIN_INVALID",
      "REVISION_INVALID",
    ]);
  });

  it("fails closed on malformed flags and global providers in cn", () => {
    const report = evaluateDeploymentRuntime(
      environment({
        IT_TOOLS_DEPLOYMENT_REGION: "cn",
        IT_TOOLS_PUBLIC_ORIGIN: "https://tools.example.cn",
        IT_TOOLS_PRO_SALES_ENABLED: "true",
        IT_TOOLS_WORKFLOW_SYNC_ENABLED: "yes",
        RESEND_API_KEY: "re_region_leak",
      }),
    );
    expect(report.ok).toBe(false);
    expect(report.issues).toEqual([
      "CN_SERVER_FEATURE_ENABLED",
      "FEATURE_FLAG_INVALID",
      "CN_PROVIDER_CONFIGURED",
    ]);
    expect(JSON.stringify(report)).not.toContain("re_region_leak");
  });

  it("binds auth and the deletion ledger to the declared region", () => {
    const report = evaluateDeploymentRuntime(
      environment({
        BETTER_AUTH_URL: "https://other.example.com",
        ACCOUNT_DELETION_LEDGER_REGION: "cn",
      }),
    );
    expect(report.issues).toEqual([
      "AUTH_ORIGIN_MISMATCH",
      "LEDGER_REGION_MISMATCH",
    ]);
  });

  it("derives regions and feature flags from the region contract", () => {
    expect([...deploymentRuntimeRegions]).toEqual(
      Object.keys(contract.regions),
    );
    expect([...deploymentRuntimeFeatureFlags]).toEqual(contract.featureFlags);
  });

  it("composes provider groups into the cn forbidden provider set", () => {
    expect([...deploymentRuntimeCnForbiddenProviders]).toEqual(
      expect.arrayContaining([
        ...deploymentRuntimeFeedbackProviders,
        ...deploymentRuntimeAuthProviders,
        ...deploymentRuntimeBillingProviders,
        ...deploymentRuntimeDeletionWorkerProviders,
      ]),
    );
    expect(new Set(deploymentRuntimeCnForbiddenProviders).size).toBe(
      deploymentRuntimeCnForbiddenProviders.length,
    );
    for (const secret of deploymentRuntimeProtectedSecrets) {
      expect(deploymentRuntimeCnForbiddenProviders).toContain(secret);
    }
  });
});
