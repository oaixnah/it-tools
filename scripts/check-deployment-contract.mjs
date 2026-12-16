import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createRegionalDeploymentPlan } from "./deployment/artifact-plan.mjs";
import { evaluateDeploymentRuntime } from "../src/lib/deployment/runtime-contract.mjs";
import { validateSupplyChainPolicy } from "./deployment/supply-chain-evidence.mjs";

/* oxlint-disable no-console -- this verifier intentionally writes CI output */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, ".next/deployment-contract-report.json");

function run(command, args) {
  return execFileSync(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function assertIncludes(source, fragments, file) {
  const missing = fragments.filter((fragment) => !source.includes(fragment));
  if (missing.length > 0) {
    throw new Error(`${file} is missing: ${missing.join(", ")}`);
  }
}

function parseEnvironmentTemplate(source) {
  return Object.fromEntries(
    source
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const separator = line.indexOf("=");
        if (separator <= 0)
          throw new Error("invalid runtime environment template");
        return [line.slice(0, separator), line.slice(separator + 1)];
      }),
  );
}

async function main() {
  const [
    contractSource,
    dockerfile,
    nextConfig,
    environmentExample,
    globalTemplate,
    cnTemplate,
    containerEntrypoint,
    dockerignore,
    regionalSmoke,
    regionalPromotion,
    regionalPromotionCore,
    regionalContainerWorkflow,
    regionalSupplyChainWorkflow,
  ] = await Promise.all([
    readFile(join(root, "config/deployment-regions.json"), "utf8"),
    readFile(join(root, "Dockerfile"), "utf8"),
    readFile(join(root, "next.config.ts"), "utf8"),
    readFile(join(root, ".env.example"), "utf8"),
    readFile(join(root, "deploy/global.runtime.example"), "utf8"),
    readFile(join(root, "deploy/cn.runtime.example"), "utf8"),
    readFile(join(root, "deploy/start-container.mjs"), "utf8"),
    readFile(join(root, ".dockerignore"), "utf8"),
    readFile(join(root, "scripts/smoke-regional-deployment.mjs"), "utf8"),
    readFile(join(root, "scripts/verify-regional-promotion.mjs"), "utf8"),
    readFile(join(root, "scripts/deployment/promotion-evidence.mjs"), "utf8"),
    readFile(join(root, ".github/workflows/regional-container.yml"), "utf8"),
    readFile(join(root, ".github/workflows/regional-supply-chain.yml"), "utf8"),
  ]);
  const contract = JSON.parse(contractSource);
  const supplyChain = validateSupplyChainPolicy(contract.artifact?.supplyChain);
  const revision = "a".repeat(40);
  createRegionalDeploymentPlan(
    {
      revision,
      global: {
        origin: "https://global.example.com",
        image: `registry.global.example/it-tools/app@sha256:${"1".repeat(64)}`,
        firstDeploy: true,
      },
      cn: {
        origin: "https://cn.example.cn",
        image: `registry.cn.example/it-tools/app@sha256:${"2".repeat(64)}`,
        firstDeploy: true,
      },
    },
    contract,
  );
  assertIncludes(
    dockerfile,
    [
      "FROM node:24-alpine",
      "IT_TOOLS_DEPLOYMENT_REGION",
      "IT_TOOLS_APP_REVISION",
      "IT_TOOLS_CSP_MODE",
      "NEXT_PUBLIC_PWA_REVISION",
      "org.opencontainers.image.revision",
      "USER nextjs",
      "HEALTHCHECK",
      "deploy/start-container.mjs",
      "COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./",
      "COPY patches ./patches",
      "COPY --from=builder --chown=nextjs:nodejs /app/config/deployment-regions.json ./config/deployment-regions.json",
    ],
    "Dockerfile",
  );
  assertIncludes(nextConfig, ['output: "standalone"'], "next.config.ts");
  assertIncludes(
    environmentExample,
    [
      "IT_TOOLS_PUBLIC_ORIGIN=",
      "IT_TOOLS_APP_REVISION=",
      "IT_TOOLS_CSP_MODE=",
      "IT_TOOLS_CLIENT_IP_HEADER=",
      "IT_TOOLS_INTERNAL_ALLOWED_CIDRS=",
    ],
    ".env.example",
  );
  assertIncludes(
    globalTemplate,
    ["IT_TOOLS_CLIENT_IP_HEADER=", "IT_TOOLS_INTERNAL_RATE_LIMIT_PER_MINUTE="],
    "deploy/global.runtime.example",
  );
  assertIncludes(
    cnTemplate,
    ["IT_TOOLS_CLIENT_IP_HEADER=", "IT_TOOLS_INTERNAL_RATE_LIMIT_PER_MINUTE="],
    "deploy/cn.runtime.example",
  );
  assertIncludes(
    containerEntrypoint,
    ["evaluateDeploymentRuntime", "spawn(command", '"SIGTERM"'],
    "deploy/start-container.mjs",
  );
  assertIncludes(
    dockerignore,
    [
      "**",
      "!config/**",
      "!src/**",
      "!scripts/build-workers.mjs",
      "!deploy/start-container.mjs",
      "!pnpm-workspace.yaml",
      "!patches/**",
    ],
    ".dockerignore",
  );
  assertIncludes(
    regionalSmoke,
    ["verifyRegionalDeployment", "REGIONAL_SMOKE_READINESS_SECRET"],
    "scripts/smoke-regional-deployment.mjs",
  );
  assertIncludes(
    regionalPromotion,
    ["createRegionalPromotionEvidence", "regional-promotion-evidence.json"],
    "scripts/verify-regional-promotion.mjs",
  );
  assertIncludes(
    regionalPromotionCore,
    [
      "eligible-for-regional-manual-approval",
      "manualApprovalRequired: true",
      "crossRegionFallback: false",
    ],
    "scripts/deployment/promotion-evidence.mjs",
  );
  assertIncludes(
    regionalContainerWorkflow,
    [
      "region: global",
      "region: cn",
      "DEPLOYMENT_READINESS_SECRET",
      "create-regional-deployment-plan.mjs",
      "REGIONAL_SMOKE_PLAN",
      "smoke-regional-deployment.mjs",
      "github.event.pull_request.head.sha",
      "anchore/sbom-action@v0",
      "aquasecurity/trivy-action@v0.36.0",
      "severity: CRITICAL,HIGH",
      'exit-code: "1"',
      "regional-supply-chain-${{ matrix.region }}-",
    ],
    ".github/workflows/regional-container.yml",
  );
  assertIncludes(
    regionalSupplyChainWorkflow,
    [
      "workflow_dispatch:",
      "id-token: write",
      "self-hosted",
      "environment: regional-${{ matrix.region }}",
      "docker/login-action@v3",
      "docker/build-push-action@v6",
      "docker buildx imagetools inspect",
      "sigstore/cosign-installer@v3",
      "cosign sign",
      "cosign verify",
      "TRIVY_DB_REPOSITORY",
      "COSIGN_PRIVATE_KEY",
      "COSIGN_PUBLIC_KEY",
      "create-supply-chain-evidence.mjs",
      "regional-supply-chain-${{ matrix.region }}-${{ inputs.revision }}",
    ],
    ".github/workflows/regional-supply-chain.yml",
  );
  for (const [region, source] of [
    ["global", globalTemplate],
    ["cn", cnTemplate],
  ]) {
    const runtime = evaluateDeploymentRuntime(
      parseEnvironmentTemplate(source),
      {
        production: true,
      },
    );
    if (!runtime.ok || runtime.region !== region) {
      throw new Error(`${region} runtime template violates deployment policy`);
    }
  }

  const report = {
    schemaVersion: 1,
    ok: true,
    commit: run("git", ["rev-parse", "HEAD"]),
    platform: contract.runtime.platform,
    nodeMajor: contract.runtime.nodeMajor,
    artifactStrategy: contract.artifact.strategy,
    dockerContextPolicy: "allowlist",
    regions: Object.keys(contract.regions),
    healthPath: contract.runtime.healthPath,
    readinessPath: contract.runtime.readinessPath,
    supplyChain,
  };
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `Deployment contract: ${report.platform}/Node ${report.nodeMajor}; ` +
      `regions=${report.regions.join(",")}; report=.next/deployment-contract-report.json`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
