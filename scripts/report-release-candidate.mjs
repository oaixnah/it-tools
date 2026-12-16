import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveCommands } from "./verify-local.mjs";

/* oxlint-disable no-console -- this reporter intentionally writes CI output */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputPath = join(root, ".next/release-candidate-report.json");
const nextEnvPath = "next-env.d.ts";
const developmentNextEnvImport = 'import "./.next/dev/types/routes.d.ts";';
const productionNextEnvImport = 'import "./.next/types/routes.d.ts";';

const requiredScripts = [
  "lint",
  "format:check",
  "test:coverage",
  "deployment:check",
  "deployment:smoke",
  "deployment:verify-promotion",
  "build",
  "test:e2e",
  "test:e2e:pwa",
  "verify:ci",
  "release:prepare-external",
  "release:status-external",
  "release:verify-external",
  "supply-chain:evidence",
  "supply-chain:verify",
  "security:prepare-drill",
  "security:verify-drill",
];

const requiredCiScripts = [
  "lint",
  "format:check",
  "docs:check",
  "architecture:check",
  "test:coverage",
  "build",
  "deployment:check",
  "migrations:check",
  "release:report",
];

const workflowContracts = [
  {
    file: ".github/workflows/ci.yml",
    required: [
      "pull_request:",
      "concurrency:",
      "ref: ${{ github.event.pull_request.head.sha || github.sha }}",
      "fetch-depth: 0",
      "pnpm verify:ci",
      "release-candidate-reports-${{ github.event.pull_request.head.sha || github.sha }}",
      "pnpm build",
      "pnpm test:e2e:chromium",
    ],
  },
  {
    file: ".github/workflows/full-browser.yml",
    required: [
      "branches: [main]",
      "schedule:",
      "concurrency:",
      "pnpm build",
      "pnpm test:e2e",
      "pnpm test:e2e:pwa",
      "pnpm deployment:check",
      "pnpm release:report",
      "release-candidate-reports-full-${{ github.sha }}",
    ],
  },
  {
    file: ".github/workflows/regional-container.yml",
    required: [
      "pull_request:",
      "concurrency:",
      "matrix:",
      "github.event.pull_request.head.sha",
      "fetch-depth: 0",
      "region: global",
      "region: cn",
      "docker build",
      "IT_TOOLS_DEPLOYMENT_REGION",
      "IT_TOOLS_APP_REVISION",
      "/api/health",
      "create-regional-deployment-plan.mjs",
      "REGIONAL_SMOKE_PLAN",
      "smoke-regional-deployment.mjs",
      "regional-smoke-${{ matrix.region }}-${{ github.event.pull_request.head.sha || github.sha }}",
      "anchore/sbom-action@v0",
      "aquasecurity/trivy-action@v0.36.0",
      "regional-supply-chain-${{ matrix.region }}-${{ github.event.pull_request.head.sha || github.sha }}",
    ],
  },
  {
    file: ".github/workflows/regional-supply-chain.yml",
    required: [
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
  },
];

function run(command, args) {
  return execFileSync(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export function resolvePnpmRuntime(packageManager, userAgent) {
  const configuredMatch =
    /^pnpm@(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?:\+.*)?$/.exec(
      packageManager ?? "",
    );
  assert(
    configuredMatch,
    "package.json must declare an exact pnpm packageManager version.",
  );

  const configured = configuredMatch[1];
  const invoked = /(?:^|\s)pnpm\/([^\s]+)/.exec(userAgent ?? "")?.[1];
  assert(
    !invoked || invoked === configured,
    `Invoked pnpm ${invoked} does not match packageManager pnpm@${configured}.`,
  );

  return {
    version: invoked ?? configured,
    configured,
    source: invoked ? "npm_config_user_agent" : "packageManager",
  };
}

export function normalizeDevelopmentNextEnv(source) {
  return source.trim().replaceAll('"./.next/dev/', '"./.next/');
}

export function assertReportCommit(reportName, reportCommit, candidateCommit) {
  assert(
    reportCommit === candidateCommit,
    `${reportName} report belongs to another commit; regenerate it.`,
  );
}

async function readJson(path) {
  return JSON.parse(await readFile(join(root, path), "utf8"));
}

async function verifyWorkflowContracts() {
  const ciSteps = resolveCommands("ci").map((step) => step.label);
  assert(
    JSON.stringify(ciSteps) === JSON.stringify(requiredCiScripts),
    `verify-local ci mode must run in order: ${requiredCiScripts.join(", ")}; found: ${ciSteps.join(", ")}`,
  );
  return Promise.all(
    workflowContracts.map(async ({ file, required }) => {
      const source = await readFile(join(root, file), "utf8");
      const missing = required.filter((fragment) => !source.includes(fragment));
      assert(missing.length === 0, `${file} is missing: ${missing.join(", ")}`);
      return { file, requiredFragments: required.length };
    }),
  );
}

async function getTrackedChanges() {
  const changedPaths = run("git", ["diff", "--name-only", "HEAD", "--"])
    .split("\n")
    .filter(Boolean);
  const ignoredGeneratedPaths = [];

  if (changedPaths.includes(nextEnvPath)) {
    const [committedNextEnv, currentNextEnv] = await Promise.all([
      Promise.resolve(run("git", ["show", `HEAD:${nextEnvPath}`])),
      readFile(join(root, nextEnvPath), "utf8"),
    ]);
    const normalizedCommittedNextEnv =
      normalizeDevelopmentNextEnv(committedNextEnv);
    const trimmedCurrentNextEnv = currentNextEnv.trim();
    const isProductionBuildRewrite =
      committedNextEnv.includes(developmentNextEnvImport) &&
      !committedNextEnv.includes(productionNextEnvImport) &&
      trimmedCurrentNextEnv.includes(productionNextEnvImport) &&
      !trimmedCurrentNextEnv.includes(developmentNextEnvImport) &&
      normalizedCommittedNextEnv === trimmedCurrentNextEnv;

    if (isProductionBuildRewrite) ignoredGeneratedPaths.push(nextEnvPath);
  }

  return {
    changedPaths,
    ignoredGeneratedPaths,
    unexpectedPaths: changedPaths.filter(
      (path) => !ignoredGeneratedPaths.includes(path),
    ),
  };
}

export async function createReleaseCandidateReport({
  allowDirty = false,
} = {}) {
  const [packageJson, pwaConfig, pwaReport, deploymentReport, workflows] =
    await Promise.all([
      readJson("package.json"),
      readJson("config/pwa-budget.json"),
      readJson(".next/pwa-budget-report.json"),
      readJson(".next/deployment-contract-report.json"),
      verifyWorkflowContracts(),
    ]);

  const missingScripts = [
    ...new Set([...requiredScripts, ...requiredCiScripts]),
  ].filter((script) => typeof packageJson.scripts?.[script] !== "string");
  assert(
    missingScripts.length === 0,
    `Missing scripts: ${missingScripts.join(", ")}`,
  );
  const pnpmRuntime = resolvePnpmRuntime(
    packageJson.packageManager,
    process.env.npm_config_user_agent,
  );

  const trackedChanges = await getTrackedChanges();
  const commit = run("git", ["rev-parse", "HEAD"]);
  assert(
    allowDirty || trackedChanges.unexpectedPaths.length === 0,
    "Tracked worktree changes exist; commit them before recording a release candidate.",
  );
  assert(
    pwaReport.schemaVersion === pwaConfig.schemaVersion,
    "PWA report schema does not match config; run pnpm build again.",
  );
  assertReportCommit("PWA", pwaReport.commit, commit);
  assert(
    !pwaReport.status?.hardLimitExceeded,
    "PWA hard budget is exceeded; this commit cannot be a release candidate.",
  );
  assert(deploymentReport.ok === true, "Deployment contract report failed.");
  assertReportCommit("Deployment contract", deploymentReport.commit, commit);

  const report = {
    schemaVersion: 1,
    candidate: {
      commit,
      branch:
        process.env.GITHUB_HEAD_REF ||
        process.env.GITHUB_REF_NAME ||
        run("git", ["branch", "--show-current"]) ||
        "detached",
      trackedWorktreeClean: trackedChanges.unexpectedPaths.length === 0,
      ignoredGeneratedPaths: trackedChanges.ignoredGeneratedPaths,
    },
    runtime: {
      node: process.version,
      pnpm: pnpmRuntime.version,
      pnpmConfigured: pnpmRuntime.configured,
      pnpmSource: pnpmRuntime.source,
    },
    repositoryContract: {
      scripts: requiredScripts,
      workflows,
    },
    pwa: {
      current: pwaReport.current,
      thresholds: pwaReport.thresholds,
      status: pwaReport.status,
    },
    deployment: deploymentReport,
  };

  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

async function main() {
  const report = await createReleaseCandidateReport({
    allowDirty: process.argv.includes("--allow-dirty"),
  });
  console.log(
    `Release report: ${report.candidate.commit} (${report.candidate.branch}); ` +
      `Node ${report.runtime.node}, pnpm ${report.runtime.pnpm} ` +
      `(${report.runtime.pnpmSource})`,
  );
  console.log(
    `PWA: ${report.pwa.current.entries} entries, ${report.pwa.current.bytes} bytes; ` +
      `report=.next/release-candidate-report.json`,
  );
  if (!report.candidate.trackedWorktreeClean) {
    console.warn(
      "Release report is a dirty-worktree rehearsal, not candidate evidence.",
    );
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
