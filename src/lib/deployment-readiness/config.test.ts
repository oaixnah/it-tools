import { describe, expect, it } from "vitest";

import {
  evaluateDeploymentConfiguration,
  readDeploymentReadinessKeyring,
} from "./config";

function globalEnvironment(overrides: Record<string, string> = {}) {
  return {
    NODE_ENV: "test",
    IT_TOOLS_DEPLOYMENT_REGION: "global",
    DATABASE_URL: "postgres://user:pass@db.example/tools",
    BETTER_AUTH_URL: "https://tools.example",
    BETTER_AUTH_SECRET: "auth-secret-value-that-is-at-least-32",
    RESEND_API_KEY: "re_test",
    AUTH_FROM_EMAIL: "IT Tools <auth@example.com>",
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: "turnstile-site",
    TURNSTILE_SECRET_KEY: "turnstile-secret",
    TURNSTILE_ALLOWED_HOSTNAMES: "tools.example",
    FEEDBACK_FROM_EMAIL: "IT Tools <feedback@example.com>",
    FEEDBACK_TO_EMAIL: "maintainer@example.com",
    UPSTASH_REDIS_REST_URL: "https://upstash.example",
    UPSTASH_REDIS_REST_TOKEN: "upstash-token",
    FEEDBACK_RATE_LIMIT_SECRET: "feedback-rate-secret-value-123456",
    IT_TOOLS_CLIENT_IP_HEADER: "x-real-ip",
    IT_TOOLS_CLIENT_IP_HOPS: "1",
    STRIPE_SECRET_KEY: `sk_test_${"s".repeat(24)}`,
    STRIPE_WEBHOOK_SECRET: `whsec_${"w".repeat(24)}`,
    STRIPE_PRO_MONTHLY_PRICE_ID: "price_monthly",
    STRIPE_PRO_YEARLY_PRICE_ID: "price_yearly",
    IT_TOOLS_PRO_SALES_ENABLED: "true",
    IT_TOOLS_WORKFLOW_SYNC_ENABLED: "true",
    IT_TOOLS_ACCOUNT_LIFECYCLE_ENABLED: "true",
    ACCOUNT_DELETION_SECRET: "deletion-secret-value-that-is-32-long",
    ACCOUNT_DELETION_WORKER_SECRET: "worker-secret-value-that-is-at-least-32",
    ACCOUNT_DELETION_LEDGER_URL: "https://ledger.example/jobs",
    ACCOUNT_DELETION_LEDGER_TOKEN: "ledger-token-value-that-is-at-least-32",
    ACCOUNT_DELETION_LEDGER_REGION: "global",
    IT_TOOLS_AUTOMATION_API_ENABLED: "true",
    AUTOMATION_API_KEY_SECRET: "automation-secret-value-that-is-32-long",
    IT_TOOLS_TEAM_SPACES_ENABLED: "true",
    TEAM_INVITE_SECRET: "team-secret-value-that-is-at-least-32",
    DEPLOYMENT_READINESS_SECRET: "readiness-secret-value-that-is-at-least-32",
    ...overrides,
  } as NodeJS.ProcessEnv;
}

describe("deployment readiness configuration", () => {
  it("reports a complete global configuration without exposing values", () => {
    const environment = globalEnvironment();
    const report = evaluateDeploymentConfiguration(environment);
    expect(report).toMatchObject({
      schemaVersion: 1,
      ok: true,
      deploymentRegion: "global",
    });
    expect(report.capabilities).toHaveLength(8);
    expect(report.capabilities.every((entry) => entry.state === "ready")).toBe(
      true,
    );
    const serialized = JSON.stringify(report);
    for (const name of [
      "BETTER_AUTH_SECRET",
      "STRIPE_SECRET_KEY",
      "AUTOMATION_API_KEY_SECRET",
      "TEAM_INVITE_SECRET",
      "DEPLOYMENT_READINESS_SECRET",
    ]) {
      expect(serialized).not.toContain(environment[name]);
    }
  });

  it("requires an explicit trusted client IP policy for feedback", () => {
    const report = evaluateDeploymentConfiguration(
      globalEnvironment({ IT_TOOLS_CLIENT_IP_HEADER: "" }),
    );
    expect(report.ok).toBe(false);
    expect(
      report.capabilities.find((entry) => entry.id === "feedback")?.issues,
    ).toContain("CONFIG_INVALID");
  });

  it("keeps a region-declared local-only deployment ready with services disabled", () => {
    const report = evaluateDeploymentConfiguration({
      NODE_ENV: "production",
      IT_TOOLS_DEPLOYMENT_REGION: "global",
      BETTER_AUTH_URL: "https://tools.example",
    } as NodeJS.ProcessEnv);
    expect(report.ok).toBe(true);
    expect(
      report.capabilities.every((entry) => entry.state === "disabled"),
    ).toBe(true);
  });

  it("reports an invalid region without attaching issues to disabled capabilities", () => {
    const report = evaluateDeploymentConfiguration({
      NODE_ENV: "production",
      IT_TOOLS_DEPLOYMENT_REGION: "unknown",
    } as NodeJS.ProcessEnv);
    expect(report).toMatchObject({
      ok: false,
      deploymentRegion: null,
      issues: ["REGION_INVALID"],
    });
    expect(
      report.capabilities.every(
        (entry) => entry.state === "disabled" && entry.issues.length === 0,
      ),
    ).toBe(true);
  });

  it("fails explicitly enabled features with malformed flags or dependencies", () => {
    const report = evaluateDeploymentConfiguration(
      globalEnvironment({
        IT_TOOLS_WORKFLOW_SYNC_ENABLED: "yes",
        IT_TOOLS_PRO_SALES_ENABLED: "true",
        IT_TOOLS_AUTOMATION_API_ENABLED: "true",
        AUTOMATION_API_KEY_SECRET: "short",
      }),
    );
    expect(report.ok).toBe(false);
    expect(
      report.capabilities.find((entry) => entry.id === "workflow-sync"),
    ).toMatchObject({ state: "error", issues: ["FEATURE_FLAG_INVALID"] });
    expect(
      report.capabilities.find((entry) => entry.id === "billing")?.issues,
    ).toContain("SALES_REQUIRES_WORKFLOW_SYNC");
    expect(
      report.capabilities.find((entry) => entry.id === "automation-api")
        ?.issues,
    ).toContain("CONFIG_INVALID");
  });

  it("rejects current global providers and global-only capabilities in cn", () => {
    const report = evaluateDeploymentConfiguration(
      globalEnvironment({
        IT_TOOLS_DEPLOYMENT_REGION: "cn",
        ACCOUNT_DELETION_LEDGER_REGION: "cn",
      }),
    );
    expect(report.deploymentRegion).toBe("cn");
    expect(report.ok).toBe(false);
    expect(
      report.capabilities.find((entry) => entry.id === "feedback")?.issues,
    ).toEqual(["PROVIDER_NOT_ALLOWED_IN_REGION"]);
    for (const id of [
      "auth",
      "billing",
      "account-deletion-worker",
      "automation-api",
      "team-spaces",
    ]) {
      expect(
        report.capabilities.find((entry) => entry.id === id)?.issues,
      ).toContain("PROVIDER_NOT_ALLOWED_IN_REGION");
    }
  });

  it("requires an independent strong readiness secret", () => {
    const environment = globalEnvironment();
    expect(readDeploymentReadinessKeyring(environment)).toEqual({
      current: environment.DEPLOYMENT_READINESS_SECRET,
      previous: null,
    });
    expect(
      readDeploymentReadinessKeyring(
        globalEnvironment({ DEPLOYMENT_READINESS_SECRET: "short" }),
      ),
    ).toBeNull();
    expect(
      readDeploymentReadinessKeyring(
        globalEnvironment({
          DEPLOYMENT_READINESS_SECRET:
            globalEnvironment().AUTOMATION_API_KEY_SECRET,
        }),
      ),
    ).toBeNull();
    expect(
      readDeploymentReadinessKeyring(
        globalEnvironment({
          DEPLOYMENT_READINESS_SECRET_PREVIOUS:
            "previous-readiness-secret-value-that-is-32",
        }),
      ),
    ).toMatchObject({
      previous: "previous-readiness-secret-value-that-is-32",
    });
  });
});
