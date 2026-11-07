import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createRegionalPromotionEvidence } from "../src/lib/deployment/promotion-evidence.mjs";

/* oxlint-disable no-console -- this command reports sanitized promotion evidence */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const defaultOutput = join(
  root,
  ".next",
  "deployment",
  "regional-promotion-evidence.json",
);
const argumentNames = new Set(["plan", "global-smoke", "cn-smoke", "output"]);

function parseArguments(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--") continue;
    if (!argument.startsWith("--")) {
      throw new Error(`Unexpected positional argument: ${argument}`);
    }
    const name = argument.slice(2);
    if (!argumentNames.has(name))
      throw new Error(`Unknown argument: --${name}`);
    if (values.has(name)) throw new Error(`Duplicate argument: --${name}`);
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${name}`);
    }
    values.set(name, value);
    index += 1;
  }
  for (const required of ["plan", "global-smoke", "cn-smoke"]) {
    if (!values.has(required)) throw new Error(`Missing --${required}`);
  }
  return values;
}

function outputPath(candidate) {
  const path = candidate ? resolve(root, candidate) : defaultOutput;
  const withinNext = relative(join(root, ".next"), path);
  if (
    isAbsolute(withinNext) ||
    withinNext === "" ||
    withinNext.startsWith("..")
  ) {
    throw new Error("--output must be a file beneath .next/");
  }
  return path;
}

async function readJson(path, label) {
  const source = await readFile(resolve(root, path), "utf8");
  if (Buffer.byteLength(source) > 64 * 1_024) {
    throw new Error(`${label} exceeds 64 KiB`);
  }
  try {
    return JSON.parse(source);
  } catch {
    throw new Error(`${label} is not valid JSON`);
  }
}

async function main() {
  const values = parseArguments(process.argv.slice(2));
  const [contract, plan, globalSmoke, cnSmoke] = await Promise.all([
    readJson("config/deployment-regions.json", "deployment contract"),
    readJson(values.get("plan"), "deployment plan"),
    readJson(values.get("global-smoke"), "global smoke report"),
    readJson(values.get("cn-smoke"), "cn smoke report"),
  ]);
  const evidence = createRegionalPromotionEvidence(
    { plan, globalSmoke, cnSmoke },
    contract,
  );
  const path = outputPath(values.get("output"));
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(evidence, null, 2)}\n`, {
    flag: "wx",
  });
  console.log(
    `Regional promotion evidence: revision=${evidence.revision}; ` +
      `decision=${evidence.decision}; report=${relative(root, path)}`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
