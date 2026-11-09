import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createSupplyChainGateReport } from "../src/lib/deployment/supply-chain-evidence.mjs";

/* oxlint-disable no-console -- this command reports sanitized supply-chain gates */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const defaultOutput = join(
  root,
  ".next",
  "release",
  "supply-chain-gate-report.json",
);
const argumentNames = new Set(["global-evidence", "cn-evidence", "output"]);

function run(command, args) {
  return execFileSync(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function parseArguments(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--") continue;
    if (!argument.startsWith("--")) {
      throw new Error(`Unexpected positional argument: ${argument}`);
    }
    const name = argument.slice(2);
    if (!argumentNames.has(name)) {
      throw new Error(`Unknown argument: --${name}`);
    }
    if (values.has(name)) throw new Error(`Duplicate argument: --${name}`);
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${name}`);
    }
    values.set(name, value);
    index += 1;
  }
  for (const required of ["global-evidence", "cn-evidence"]) {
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
  if (Buffer.byteLength(source) > 128 * 1_024) {
    throw new Error(`${label} exceeds 128 KiB`);
  }
  try {
    return JSON.parse(source);
  } catch {
    throw new Error(`${label} is not valid JSON`);
  }
}

async function readPolicy() {
  const contract = JSON.parse(
    await readFile(join(root, "config/deployment-regions.json"), "utf8"),
  );
  return contract.artifact?.supplyChain;
}

async function main() {
  const values = parseArguments(process.argv.slice(2));
  const changedPaths = run("git", ["diff", "--name-only", "HEAD", "--"]);
  if (changedPaths) {
    throw new Error(
      "Tracked worktree changes exist; commit them before verifying supply-chain evidence.",
    );
  }
  const commit = run("git", ["rev-parse", "HEAD"]);
  const [globalEvidence, cnEvidence, policy] = await Promise.all([
    readJson(values.get("global-evidence"), "global supply-chain evidence"),
    readJson(values.get("cn-evidence"), "cn supply-chain evidence"),
    readPolicy(),
  ]);
  const report = createSupplyChainGateReport(
    { global: globalEvidence, cn: cnEvidence },
    policy,
    commit,
  );
  const path = outputPath(values.get("output"));
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`, {
    flag: "wx",
  });
  console.log(
    `Supply-chain gates: revision=${report.revision}; ` +
      `decision=${report.decision}; report=${relative(root, path)}`,
  );
  console.log("Final regional registry approval is still required.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
