import { beforeAll, describe, expect, it } from "vitest";

import {
  loadDeploymentConfigInputs,
  validateDeploymentConfig,
} from "../check-deployment-config.mjs";

let baseInputs: Awaited<ReturnType<typeof loadDeploymentConfigInputs>>;

function inputsCopy() {
  return structuredClone(baseInputs);
}

beforeAll(async () => {
  baseInputs = await loadDeploymentConfigInputs();
});

describe("deployment configuration consistency checker", () => {
  it("accepts the repository deployment configuration", () => {
    expect(validateDeploymentConfig(baseInputs)).toEqual([]);
  });

  it("reports missing provider keys in the environment example", () => {
    const inputs = inputsCopy();
    inputs.environmentExample = inputs.environmentExample.replace(
      /^RESEND_API_KEY=.*\n/m,
      "",
    );

    expect(validateDeploymentConfig(inputs)).toContain(
      ".env.example is missing provider key RESEND_API_KEY",
    );
  });

  it("reports duplicate keys in the environment example", () => {
    const inputs = inputsCopy();
    inputs.environmentExample += "\nIT_TOOLS_PRO_SALES_ENABLED=false\n";

    expect(validateDeploymentConfig(inputs)).toContain(
      ".env.example defines IT_TOOLS_PRO_SALES_ENABLED more than once",
    );
  });

  it("fails closed when a runtime example enables a feature flag", () => {
    const inputs = inputsCopy();
    inputs.runtimeExamples.global = inputs.runtimeExamples.global.replace(
      "IT_TOOLS_PRO_SALES_ENABLED=false",
      "IT_TOOLS_PRO_SALES_ENABLED=true",
    );

    expect(validateDeploymentConfig(inputs)).toContain(
      "deploy/global.runtime.example must set IT_TOOLS_PRO_SALES_ENABLED=false",
    );
  });

  it("reports missing and unknown runtime examples", () => {
    const inputs = inputsCopy();
    delete inputs.runtimeExamples.cn;
    inputs.runtimeExamples.eu = inputs.runtimeExamples.global.replace(
      "IT_TOOLS_DEPLOYMENT_REGION=global",
      "IT_TOOLS_DEPLOYMENT_REGION=eu",
    );
    const problems = validateDeploymentConfig(inputs);

    expect(problems).toContain("deploy/cn.runtime.example is missing");
    expect(problems).toContain(
      "deploy/eu.runtime.example is not a configured region",
    );
  });

  it("reports feature flag drift in readiness configuration", () => {
    const inputs = inputsCopy();
    inputs.readinessSource += '\nconst legacy = "IT_TOOLS_LEGACY_ENABLED";\n';
    const problems = validateDeploymentConfig(inputs);

    expect(problems).toContain(
      "deployment-readiness/config.ts references unknown feature flag IT_TOOLS_LEGACY_ENABLED",
    );
  });

  it("reports feature flag drift between config and runtime", () => {
    const inputs = inputsCopy();
    inputs.contract.featureFlags = inputs.contract.featureFlags.filter(
      (flag: string) => flag !== "IT_TOOLS_PRO_SALES_ENABLED",
    );

    expect(validateDeploymentConfig(inputs)).toContain(
      "runtime feature flags must match config/deployment-regions.json featureFlags",
    );
  });

  it("reports workflow build environment drift", () => {
    const inputs = inputsCopy();
    inputs.workflows[".github/workflows/ci.yml"] = inputs.workflows[
      ".github/workflows/ci.yml"
    ]
      .replace(/^\s+RESEND_API_KEY:.*\n/m, "")
      .replace(
        'IT_TOOLS_CLIENT_IP_HOPS: "1"',
        'IT_TOOLS_CLIENT_IP_HOPS: "1"\n          IT_TOOLS_UNKNOWN_KEY: value',
      );
    const problems = validateDeploymentConfig(inputs);

    expect(problems).toContain(
      ".github/workflows/ci.yml pnpm build env is missing RESEND_API_KEY",
    );
    expect(problems).toContain(
      ".github/workflows/ci.yml pnpm build env has unexpected IT_TOOLS_UNKNOWN_KEY",
    );
  });

  it("reports regional workflow matrix and build argument drift", () => {
    const inputs = inputsCopy();
    inputs.workflows[".github/workflows/regional-container.yml"] =
      inputs.workflows[".github/workflows/regional-container.yml"].replace(
        "          - region: cn\n",
        "          - region: eu\n",
      );
    inputs.workflows[".github/workflows/regional-supply-chain.yml"] =
      inputs.workflows[".github/workflows/regional-supply-chain.yml"].replace(
        "            NEXT_PUBLIC_TURNSTILE_SITE_KEY=",
        "            NEXT_PUBLIC_TURNSTILE_SITE_KEY_TYPO=",
      );
    const problems = validateDeploymentConfig(inputs);

    expect(problems).toContain(
      ".github/workflows/regional-container.yml region matrix must match deployment regions",
    );
    expect(problems).toContain(
      ".github/workflows/regional-supply-chain.yml build args is missing NEXT_PUBLIC_TURNSTILE_SITE_KEY",
    );
    expect(problems).toContain(
      ".github/workflows/regional-supply-chain.yml build args has unexpected NEXT_PUBLIC_TURNSTILE_SITE_KEY_TYPO",
    );
  });
});
