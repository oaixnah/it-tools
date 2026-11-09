import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  createMigrationLedgerReport,
  inspectMigrations,
} from "../src/lib/database/migration-ledger.mjs";
import { createStagingSecurityEvidenceTemplate } from "../src/lib/deployment/staging-security-evidence.mjs";

/* oxlint-disable no-console -- this command creates a sanitized pending template */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const defaultOutput = join(
  root,
  ".next",
  "release",
  "staging-security-drill-template.json",
);
const argumentNames = new Set(["output"]);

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

async function readMigrationLedger() {
  const migrationsDirectory = join(root, "migrations");
  const fileNames = (await readdir(migrationsDirectory))
    .filter((fileName) => fileName.endsWith(".sql"))
    .sort();
  const files = await Promise.all(
    fileNames.map(async (fileName) => ({
      fileName,
      sql: await readFile(join(migrationsDirectory, fileName), "utf8"),
    })),
  );
  const inspection = inspectMigrations(files);
  if (!inspection.ok) throw new Error(inspection.problems.join("\n"));
  return createMigrationLedgerReport(inspection.migrations);
}

async function main() {
  const values = parseArguments(process.argv.slice(2));
  const changedPaths = run("git", ["diff", "--name-only", "HEAD", "--"]);
  if (changedPaths) {
    throw new Error(
      "Tracked worktree changes exist; commit them before preparing staging security evidence.",
    );
  }
  const commit = run("git", ["rev-parse", "HEAD"]);
  const ledger = await readMigrationLedger();
  const template = createStagingSecurityEvidenceTemplate(commit, ledger);
  const path = outputPath(values.get("output"));
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(template, null, 2)}\n`, {
    flag: "wx",
  });
  console.log(
    `Staging security drill template: revision=${commit}; ` +
      `status=pending; report=${relative(root, path)}`,
  );
  console.log("The pending template cannot pass verification.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
