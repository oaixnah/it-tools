import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";

import {
  deploymentRuntimeCnForbiddenProviders,
  deploymentRuntimeFeatureFlags,
  deploymentRuntimeFeedbackProviders,
  deploymentRuntimeRegions,
} from "../src/lib/deployment/runtime-contract.mjs";

/* oxlint-disable no-console -- this verifier intentionally writes CI output */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CI_WORKFLOW = ".github/workflows/ci.yml";
const FULL_BROWSER_WORKFLOW = ".github/workflows/full-browser.yml";
const REGIONAL_CONTAINER_WORKFLOW = ".github/workflows/regional-container.yml";
const REGIONAL_SUPPLY_CHAIN_WORKFLOW =
  ".github/workflows/regional-supply-chain.yml";
const workflowFiles = [
  CI_WORKFLOW,
  FULL_BROWSER_WORKFLOW,
  REGIONAL_CONTAINER_WORKFLOW,
  REGIONAL_SUPPLY_CHAIN_WORKFLOW,
];
const runtimeIdentityKeys = [
  "IT_TOOLS_DEPLOYMENT_REGION",
  "IT_TOOLS_PUBLIC_ORIGIN",
  "IT_TOOLS_APP_REVISION",
  "IT_TOOLS_CSP_MODE",
  "IT_TOOLS_CLIENT_IP_HEADER",
  "IT_TOOLS_CLIENT_IP_HOPS",
  "IT_TOOLS_INTERNAL_ALLOWED_CIDRS",
  "IT_TOOLS_INTERNAL_RATE_LIMIT_PER_MINUTE",
  "NEXT_PUBLIC_PWA_REVISION",
  "DEPLOYMENT_READINESS_SECRET",
  "DEPLOYMENT_READINESS_SECRET_PREVIOUS",
  "BETTER_AUTH_URL",
  "AUTH_TRUSTED_ORIGINS",
  "ACCOUNT_DELETION_LEDGER_REGION",
];

function parseTemplate(source, label, problems) {
  const entries = new Map();
  const lines = source.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator <= 0) {
      problems.push(`${label}:${index + 1} is not KEY=VALUE`);
      continue;
    }
    const key = line.slice(0, separator).trim();
    const entryValue = line.slice(separator + 1);
    if (!key) {
      problems.push(`${label}:${index + 1} is missing a key`);
      continue;
    }
    if (entries.has(key)) {
      problems.push(`${label} defines ${key} more than once`);
      continue;
    }
    entries.set(key, entryValue);
  }
  return entries;
}

function parseWorkflow(source, file, problems) {
  try {
    const document = parseYaml(source);
    if (!document || typeof document !== "object") {
      throw new Error("empty workflow");
    }
    return document;
  } catch (error) {
    problems.push(
      `${file} is not valid YAML: ${error instanceof Error ? error.message : String(error)}`,
    );
    return null;
  }
}

function findBuildEnv(document) {
  for (const job of Object.values(document?.jobs ?? {})) {
    const steps = Array.isArray(job?.steps) ? job.steps : [];
    for (const step of steps) {
      if (typeof step?.run === "string" && step.run.trim() === "pnpm build") {
        if (
          step.env &&
          typeof step.env === "object" &&
          !Array.isArray(step.env)
        ) {
          return step.env;
        }
        return null;
      }
    }
  }
  return null;
}

function matrixRegions(document) {
  const regions = [];
  for (const job of Object.values(document?.jobs ?? {})) {
    const include = job?.strategy?.matrix?.include;
    if (!Array.isArray(include)) continue;
    for (const entry of include) {
      if (entry && typeof entry === "object" && "region" in entry) {
        regions.push(String(entry.region));
      }
    }
  }
  return regions;
}

function collectShellOptionKeys(document, option) {
  const keys = [];
  const pattern = new RegExp(`--${option}\\s+([A-Z][A-Z0-9_]*)(?==)`, "g");
  for (const job of Object.values(document?.jobs ?? {})) {
    const steps = Array.isArray(job?.steps) ? job.steps : [];
    for (const step of steps) {
      if (typeof step?.run !== "string") continue;
      for (const match of step.run.matchAll(pattern)) {
        keys.push(match[1]);
      }
    }
  }
  return [...new Set(keys)];
}

function collectBuildArgsKeys(document) {
  const keys = [];
  for (const job of Object.values(document?.jobs ?? {})) {
    const steps = Array.isArray(job?.steps) ? job.steps : [];
    for (const step of steps) {
      const buildArgs = step?.with?.["build-args"];
      if (typeof buildArgs !== "string") continue;
      for (const line of buildArgs.split("\n")) {
        const match = /^\s*([A-Z][A-Z0-9_]*)=/.exec(line);
        if (match) keys.push(match[1]);
      }
    }
  }
  return [...new Set(keys)];
}

function compareKeys(problems, label, actualKeys, expectedKeys) {
  const actual = new Set(actualKeys);
  const expected = new Set(expectedKeys);
  for (const key of expected) {
    if (!actual.has(key)) problems.push(`${label} is missing ${key}`);
  }
  for (const key of actual) {
    if (!expected.has(key)) problems.push(`${label} has unexpected ${key}`);
  }
}

export async function loadDeploymentConfigInputs(rootDir = root) {
  const deployEntries = await readdir(join(rootDir, "deploy"));
  const runtimeExampleNames = deployEntries
    .filter((name) => name.endsWith(".runtime.example"))
    .sort();
  const [contractSource, environmentExample, readinessSource, ...files] =
    await Promise.all([
      readFile(join(rootDir, "config/deployment-regions.json"), "utf8"),
      readFile(join(rootDir, ".env.example"), "utf8"),
      readFile(join(rootDir, "src/lib/deployment-readiness/config.ts"), "utf8"),
      ...workflowFiles.map((file) => readFile(join(rootDir, file), "utf8")),
      ...runtimeExampleNames.map((name) =>
        readFile(join(rootDir, "deploy", name), "utf8"),
      ),
    ]);
  const workflowSources = Object.fromEntries(
    workflowFiles.map((file, index) => [file, files[index]]),
  );
  const runtimeExamples = Object.fromEntries(
    runtimeExampleNames.map((name, index) => [
      name.slice(0, -".runtime.example".length),
      files[workflowFiles.length + index],
    ]),
  );
  return {
    contract: JSON.parse(contractSource),
    runtime: {
      regions: [...deploymentRuntimeRegions],
      featureFlags: [...deploymentRuntimeFeatureFlags],
      feedbackProviders: [...deploymentRuntimeFeedbackProviders],
      cnForbiddenProviders: [...deploymentRuntimeCnForbiddenProviders],
    },
    environmentExample,
    runtimeExamples,
    readinessSource,
    workflows: workflowSources,
  };
}

export function validateDeploymentConfig(inputs) {
  const {
    contract,
    runtime,
    environmentExample,
    runtimeExamples,
    readinessSource,
    workflows,
  } = inputs;
  const problems = [];
  const featureFlags = Array.isArray(contract?.featureFlags)
    ? contract.featureFlags
    : [];
  if (featureFlags.length === 0) {
    problems.push("config/deployment-regions.json must define featureFlags");
  }
  if (new Set(featureFlags).size !== featureFlags.length) {
    problems.push(
      "config/deployment-regions.json featureFlags must not contain duplicates",
    );
  }
  const contractRegions =
    contract?.regions &&
    typeof contract.regions === "object" &&
    !Array.isArray(contract.regions)
      ? Object.keys(contract.regions)
      : [];
  if (contractRegions.length === 0) {
    problems.push(
      "config/deployment-regions.json must define at least one region",
    );
  }
  if (JSON.stringify(runtime.regions) !== JSON.stringify(contractRegions)) {
    problems.push(
      "runtime regions must match config/deployment-regions.json regions",
    );
  }
  if (JSON.stringify(runtime.featureFlags) !== JSON.stringify(featureFlags)) {
    problems.push(
      "runtime feature flags must match config/deployment-regions.json featureFlags",
    );
  }
  for (const [region, policy] of Object.entries(contract?.regions ?? {})) {
    if (!Array.isArray(policy?.forcedDisabledFlags)) {
      problems.push(
        `config/deployment-regions.json region ${region} must list forcedDisabledFlags`,
      );
      continue;
    }
    for (const flag of policy.forcedDisabledFlags) {
      if (!featureFlags.includes(flag)) {
        problems.push(
          `config/deployment-regions.json region ${region} disables unknown feature flag ${flag}`,
        );
      }
    }
  }
  const providerKeys = runtime.cnForbiddenProviders;
  if (new Set(providerKeys).size !== providerKeys.length) {
    problems.push("runtime provider keys must not contain duplicates");
  }
  for (const provider of runtime.feedbackProviders) {
    if (!providerKeys.includes(provider)) {
      problems.push(
        `runtime feedback provider ${provider} is not covered by cnForbiddenProviders`,
      );
    }
  }

  const envExample = parseTemplate(
    environmentExample,
    ".env.example",
    problems,
  );
  const regionValue = envExample.get("IT_TOOLS_DEPLOYMENT_REGION");
  if (regionValue === undefined) {
    problems.push(".env.example is missing IT_TOOLS_DEPLOYMENT_REGION");
  } else if (!runtime.regions.includes(regionValue)) {
    problems.push(".env.example IT_TOOLS_DEPLOYMENT_REGION is invalid");
  }
  for (const flag of runtime.featureFlags) {
    const value = envExample.get(flag);
    if (value === undefined) {
      problems.push(`.env.example is missing feature flag ${flag}`);
    } else if (value !== "false") {
      problems.push(`.env.example must set ${flag}=false`);
    }
  }
  for (const key of envExample.keys()) {
    if (
      key.startsWith("IT_TOOLS_") &&
      key.endsWith("_ENABLED") &&
      !runtime.featureFlags.includes(key)
    ) {
      problems.push(`.env.example declares unknown feature flag ${key}`);
    }
  }
  for (const provider of providerKeys) {
    const value = envExample.get(provider);
    if (value === undefined) {
      problems.push(`.env.example is missing provider key ${provider}`);
    } else if (value !== "") {
      problems.push(`.env.example must leave ${provider} empty`);
    }
  }

  for (const region of runtime.regions) {
    if (!(region in runtimeExamples)) {
      problems.push(`deploy/${region}.runtime.example is missing`);
    }
  }
  for (const region of Object.keys(runtimeExamples)) {
    if (!runtime.regions.includes(region)) {
      problems.push(
        `deploy/${region}.runtime.example is not a configured region`,
      );
    }
  }
  for (const [region, source] of Object.entries(runtimeExamples)) {
    const label = `deploy/${region}.runtime.example`;
    const entries = parseTemplate(source, label, problems);
    if (entries.get("IT_TOOLS_DEPLOYMENT_REGION") !== region) {
      problems.push(`${label} must set IT_TOOLS_DEPLOYMENT_REGION=${region}`);
    }
    for (const flag of runtime.featureFlags) {
      const value = entries.get(flag);
      if (value === undefined) {
        problems.push(`${label} is missing feature flag ${flag}`);
      } else if (value !== "false") {
        problems.push(`${label} must set ${flag}=false`);
      }
    }
    for (const provider of providerKeys) {
      if (entries.has(provider)) {
        problems.push(`${label} must not configure provider key ${provider}`);
      }
    }
  }

  const readinessFlags = new Set(
    readinessSource.match(/\bIT_TOOLS_[A-Z0-9_]+_ENABLED\b/g) ?? [],
  );
  for (const flag of readinessFlags) {
    if (!runtime.featureFlags.includes(flag)) {
      problems.push(
        `deployment-readiness/config.ts references unknown feature flag ${flag}`,
      );
    }
  }
  for (const flag of runtime.featureFlags) {
    if (!readinessFlags.has(flag)) {
      problems.push(
        `deployment-readiness/config.ts does not reference feature flag ${flag}`,
      );
    }
  }

  const parsedWorkflows = new Map();
  for (const file of workflowFiles) {
    const source = workflows?.[file];
    if (typeof source !== "string") {
      problems.push(`missing workflow source ${file}`);
      continue;
    }
    const document = parseWorkflow(source, file, problems);
    if (document) parsedWorkflows.set(file, document);
  }

  const expectedBuildEnvKeys = [
    "IT_TOOLS_DEPLOYMENT_REGION",
    ...runtime.feedbackProviders,
    "IT_TOOLS_CLIENT_IP_HEADER",
    "IT_TOOLS_CLIENT_IP_HOPS",
  ];
  const expectedContainerBuildArgs = [
    "IT_TOOLS_DEPLOYMENT_REGION",
    "IT_TOOLS_APP_REVISION",
  ];
  const expectedContainerRunEnv = [
    "IT_TOOLS_PUBLIC_ORIGIN",
    "DEPLOYMENT_READINESS_SECRET",
  ];
  const expectedSupplyChainBuildArgs = [
    "IT_TOOLS_DEPLOYMENT_REGION",
    "IT_TOOLS_APP_REVISION",
    "IT_TOOLS_CSP_MODE",
    "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  ];
  const canonicalDeploymentKeys = new Set([
    ...runtime.featureFlags,
    ...runtime.cnForbiddenProviders,
    ...runtimeIdentityKeys,
  ]);
  for (const key of [
    ...expectedBuildEnvKeys,
    ...expectedContainerBuildArgs,
    ...expectedContainerRunEnv,
    ...expectedSupplyChainBuildArgs,
  ]) {
    if (!canonicalDeploymentKeys.has(key)) {
      problems.push(
        `deployment config is missing canonical workflow key ${key}`,
      );
    }
  }

  for (const file of [CI_WORKFLOW, FULL_BROWSER_WORKFLOW]) {
    const document = parsedWorkflows.get(file);
    if (!document) continue;
    const env = findBuildEnv(document);
    const label = `${file} pnpm build env`;
    if (!env) {
      problems.push(`${label} is missing`);
      continue;
    }
    compareKeys(problems, label, Object.keys(env), expectedBuildEnvKeys);
    const region = env.IT_TOOLS_DEPLOYMENT_REGION;
    if (typeof region !== "string" || !runtime.regions.includes(region)) {
      problems.push(`${label} IT_TOOLS_DEPLOYMENT_REGION is invalid`);
    }
  }

  for (const file of [
    REGIONAL_CONTAINER_WORKFLOW,
    REGIONAL_SUPPLY_CHAIN_WORKFLOW,
  ]) {
    const document = parsedWorkflows.get(file);
    if (!document) continue;
    const regions = matrixRegions(document);
    if (JSON.stringify(regions) !== JSON.stringify(runtime.regions)) {
      problems.push(`${file} region matrix must match deployment regions`);
    }
  }

  const container = parsedWorkflows.get(REGIONAL_CONTAINER_WORKFLOW);
  if (container) {
    const buildArgs = collectShellOptionKeys(container, "build-arg");
    compareKeys(
      problems,
      `${REGIONAL_CONTAINER_WORKFLOW} build args`,
      buildArgs,
      expectedContainerBuildArgs,
    );
    const runEnv = collectShellOptionKeys(container, "env");
    compareKeys(
      problems,
      `${REGIONAL_CONTAINER_WORKFLOW} docker env`,
      runEnv,
      expectedContainerRunEnv,
    );
    for (const key of [...buildArgs, ...runEnv]) {
      if (!canonicalDeploymentKeys.has(key)) {
        problems.push(
          `${REGIONAL_CONTAINER_WORKFLOW} uses unknown deployment key ${key}`,
        );
      }
    }
  }

  const supplyChain = parsedWorkflows.get(REGIONAL_SUPPLY_CHAIN_WORKFLOW);
  if (supplyChain) {
    const buildArgs = collectBuildArgsKeys(supplyChain);
    compareKeys(
      problems,
      `${REGIONAL_SUPPLY_CHAIN_WORKFLOW} build args`,
      buildArgs,
      expectedSupplyChainBuildArgs,
    );
    for (const key of buildArgs) {
      if (!canonicalDeploymentKeys.has(key)) {
        problems.push(
          `${REGIONAL_SUPPLY_CHAIN_WORKFLOW} uses unknown deployment key ${key}`,
        );
      }
    }
  }

  return problems;
}

async function main() {
  const problems = validateDeploymentConfig(await loadDeploymentConfigInputs());
  if (problems.length > 0) {
    throw new Error(
      `Deployment configuration consistency check failed:\n- ${problems.join("\n- ")}`,
    );
  }
  console.log(
    `Deployment config: regions=${deploymentRuntimeRegions.join(",")}; ` +
      `featureFlags=${deploymentRuntimeFeatureFlags.length}; ` +
      `providers=${deploymentRuntimeCnForbiddenProviders.length}`,
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
