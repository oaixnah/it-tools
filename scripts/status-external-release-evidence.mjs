import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createExternalEvidenceStatusReport } from "../src/lib/deployment/external-release-evidence.mjs";

/* oxlint-disable no-console -- this command reports sanitized release gaps */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const defaultOutput = join(
  root,
  ".next",
  "release",
  "external-evidence-status.json",
);
const argumentNames = new Set(["evidence", "regional-promotion", "output"]);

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
  if (!values.has("evidence")) throw new Error("Missing --evidence");
  return values;
}

function outputPath(candidate, evidencePath) {
  const path = candidate ? resolve(root, candidate) : defaultOutput;
  const withinNext = relative(join(root, ".next"), path);
  if (
    isAbsolute(withinNext) ||
    withinNext === "" ||
    withinNext.startsWith("..")
  ) {
    throw new Error("--output must be a file beneath .next/");
  }
  if (path === evidencePath) {
    throw new Error("--output must not overwrite the evidence input");
  }
  return path;
}

async function readJson(path, label, maximumBytes) {
  const source = await readFile(path, "utf8");
  if (Buffer.byteLength(source) > maximumBytes) {
    throw new Error(`${label} exceeds ${maximumBytes / 1_024} KiB`);
  }
  try {
    return JSON.parse(source);
  } catch {
    throw new Error(`${label} is not valid JSON`);
  }
}

async function main() {
  const values = parseArguments(process.argv.slice(2));
  const changedPaths = run("git", ["diff", "--name-only", "HEAD", "--"]);
  if (changedPaths) {
    throw new Error(
      "Tracked worktree changes exist; commit them before inspecting external release evidence.",
    );
  }
  const commit = run("git", ["rev-parse", "HEAD"]);
  const evidencePath = resolve(root, values.get("evidence"));
  const promotionPath = values.has("regional-promotion")
    ? resolve(root, values.get("regional-promotion"))
    : null;
  const [evidence, regionalPromotion] = await Promise.all([
    readJson(evidencePath, "external evidence", 128 * 1_024),
    promotionPath
      ? readJson(promotionPath, "regional promotion evidence", 64 * 1_024)
      : Promise.resolve(null),
  ]);
  const report = createExternalEvidenceStatusReport(
    evidence,
    regionalPromotion,
    commit,
  );
  const path = outputPath(values.get("output"), evidencePath);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `External evidence status: revision=${commit}; decision=${report.decision}; ` +
      `report=${relative(root, path)}`,
  );
  for (const [name, gate] of Object.entries(report.gates)) {
    console.log(
      `${name}: ${gate.status}${gate.issue ? ` (${gate.issue.code})` : ""}`,
    );
  }
  console.log(
    "This status report is not release evidence and cannot declare Go.",
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
