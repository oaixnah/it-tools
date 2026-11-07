import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { createRegionalDeploymentPlan } from "../src/lib/deployment/artifact-plan.mjs";

/* oxlint-disable no-console -- this command reports its generated artifact */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const defaultOutput = join(
  root,
  ".next",
  "deployment",
  "regional-deployment-plan.json",
);

const valueArguments = new Set([
  "revision",
  "global-origin",
  "global-image",
  "global-previous-image",
  "cn-origin",
  "cn-image",
  "cn-previous-image",
  "output",
]);
const booleanArguments = new Set(["global-first-deploy", "cn-first-deploy"]);

function parseArguments(argv) {
  const values = new Map();
  const booleans = new Set();
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--") continue;
    if (!argument.startsWith("--")) {
      throw new Error(`Unexpected positional argument: ${argument}`);
    }
    const name = argument.slice(2);
    if (booleanArguments.has(name)) {
      if (booleans.has(name)) throw new Error(`Duplicate argument: --${name}`);
      booleans.add(name);
      continue;
    }
    if (!valueArguments.has(name))
      throw new Error(`Unknown argument: --${name}`);
    if (values.has(name)) throw new Error(`Duplicate argument: --${name}`);
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${name}`);
    }
    values.set(name, value);
    index += 1;
  }
  for (const required of [
    "revision",
    "global-origin",
    "global-image",
    "cn-origin",
    "cn-image",
  ]) {
    if (!values.has(required)) throw new Error(`Missing --${required}`);
  }
  return { values, booleans };
}

function outputPath(candidate) {
  const path = candidate ? resolve(root, candidate) : defaultOutput;
  const nextRoot = join(root, ".next");
  const withinNext = relative(nextRoot, path);
  if (
    isAbsolute(withinNext) ||
    withinNext === "" ||
    withinNext.startsWith("..")
  ) {
    throw new Error("--output must be a file beneath .next/");
  }
  return path;
}

export async function createPlanFromArguments(argv) {
  const { values, booleans } = parseArguments(argv);
  const contract = JSON.parse(
    await readFile(join(root, "config/deployment-regions.json"), "utf8"),
  );
  const plan = createRegionalDeploymentPlan(
    {
      revision: values.get("revision"),
      global: {
        origin: values.get("global-origin"),
        image: values.get("global-image"),
        previousImage: values.get("global-previous-image") ?? null,
        firstDeploy: booleans.has("global-first-deploy"),
      },
      cn: {
        origin: values.get("cn-origin"),
        image: values.get("cn-image"),
        previousImage: values.get("cn-previous-image") ?? null,
        firstDeploy: booleans.has("cn-first-deploy"),
      },
    },
    contract,
  );
  const path = outputPath(values.get("output"));
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(plan, null, 2)}\n`, {
    flag: "wx",
  });
  return { path, plan };
}

async function main() {
  const { path, plan } = await createPlanFromArguments(process.argv.slice(2));
  console.log(
    `Regional deployment plan: revision=${plan.revision}; ` +
      `global=${plan.regions.global.image}; cn=${plan.regions.cn.image}`,
  );
  console.log(`Plan written to ${relative(root, path)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
