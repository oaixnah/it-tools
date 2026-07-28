import { describe, expect, it } from "vitest";

import {
  inspectDockerCompose,
  redactDockerComposeInspection,
} from "../docker-compose/transform";
import {
  inspectDockerfile,
  redactDockerfileInspection,
} from "../dockerfile/transform";
import { inspectDotenv, redactDotenvInspection } from "../dotenv/transform";
import {
  inspectKubernetesManifest,
  redactKubernetesInspection,
} from "../kubernetes/transform";
import type { ConfigDiagnostic, ConfigDiagnosticSummary } from "./types";

interface ConfigInspectionContract {
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}

function expectGovernedContract<T extends ConfigInspectionContract>(
  source: string,
  inspect: (
    value: string,
  ) => { ok: true; value: T } | { ok: false; error: { message: string } },
  redact: (value: T) => unknown,
  diagnosticCode: string,
  diagnosticSeverity: ConfigDiagnostic["severity"],
  privateValues: readonly string[],
) {
  const result = inspect(source);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);

  const inspection = result.value;
  const diagnostic = inspection.diagnostics.find(
    (item) => item.code === diagnosticCode,
  );
  expect(diagnostic).toMatchObject({
    code: diagnosticCode,
    severity: diagnosticSeverity,
  });
  expect(diagnostic?.location ?? diagnostic?.path).toBeTruthy();
  expect(inspection.summary).toEqual({
    total: inspection.diagnostics.length,
    errors: inspection.diagnostics.filter((item) => item.severity === "error")
      .length,
    warnings: inspection.diagnostics.filter(
      (item) => item.severity === "warning",
    ).length,
    info: inspection.diagnostics.filter((item) => item.severity === "info")
      .length,
  });
  expect(inspect(source)).toMatchObject({
    ok: true,
    value: { report: inspection.report },
  });

  const governedOutputs = JSON.stringify({
    report: inspection.report,
    historySnapshot: redact(inspection),
    workspaceOutput: inspection.report,
  });
  for (const privateValue of privateValues) {
    expect(governedOutputs).not.toContain(privateValue);
  }
}

describe("DevOps configuration hygiene contracts", () => {
  it("keeps dotenv diagnostics stable and all governed outputs redacted", () => {
    const publicValue = "dotenv-public-canary";
    const secretValue = "dotenv-secret-canary";
    const source = `PUBLIC_NAME=${publicValue}\nAPI_TOKEN=${secretValue}`;

    expectGovernedContract(
      source,
      inspectDotenv,
      redactDotenvInspection,
      "DOTENV_SENSITIVE_VALUE",
      "info",
      [publicValue, secretValue],
    );
  });

  it("keeps Dockerfile diagnostics stable and all governed outputs redacted", () => {
    const imageValue = "dockerfile-image-canary:latest";
    const secretValue = "dockerfile-secret-canary";
    const source = [
      `FROM ${imageValue}`,
      `ENV API_TOKEN=${secretValue}`,
      "USER 1000",
    ].join("\n");

    expectGovernedContract(
      source,
      inspectDockerfile,
      redactDockerfileInspection,
      "DOCKERFILE_SECRET_IN_ARG_OR_ENV",
      "warning",
      [imageValue, secretValue],
    );
  });

  it("keeps Compose diagnostics stable and all governed outputs redacted", () => {
    const imageValue = "compose-image-canary:latest";
    const secretValue = "compose-secret-canary";
    const source = [
      "services:",
      "  app:",
      `    image: ${imageValue}`,
      "    environment:",
      `      API_TOKEN: ${secretValue}`,
    ].join("\n");

    expectGovernedContract(
      source,
      inspectDockerCompose,
      redactDockerComposeInspection,
      "COMPOSE_SENSITIVE_ENVIRONMENT",
      "warning",
      [imageValue, secretValue],
    );
  });

  it("keeps Kubernetes diagnostics stable and all governed outputs redacted", () => {
    const nameValue = "kubernetes-name-canary";
    const imageValue = "kubernetes-image-canary:latest";
    const secretValue = "kubernetes-secret-canary";
    const source = [
      "apiVersion: v1",
      "kind: Pod",
      `metadata: { name: ${nameValue} }`,
      "spec:",
      "  containers:",
      "    - name: app",
      `      image: ${imageValue}`,
      "      env:",
      "        - name: API_TOKEN",
      `          value: ${secretValue}`,
    ].join("\n");

    expectGovernedContract(
      source,
      inspectKubernetesManifest,
      redactKubernetesInspection,
      "K8S_SENSITIVE_ENV_VALUE",
      "warning",
      [nameValue, imageValue, secretValue],
    );
  });
});
