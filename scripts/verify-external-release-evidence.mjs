import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createExternalReleaseGateReport } from "../src/lib/deployment/external-release-evidence.mjs";
import { verifyGitHubReleaseEvidence } from "../src/lib/deployment/github-evidence.mjs";

/* oxlint-disable no-console -- this command reports sanitized release gates */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const defaultOutput = join(
  root,
  ".next",
  "release",
  "external-release-gate-report.json",
);
const argumentNames = new Set([
  "evidence",
  "regional-promotion",
  "output",
  "github-repository",
]);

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
  for (const required of ["evidence", "regional-promotion"]) {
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

async function readJson(path, label, maximumBytes) {
  const source = await readFile(resolve(root, path), "utf8");
  if (Buffer.byteLength(source) > maximumBytes) {
    throw new Error(`${label} exceeds ${maximumBytes / 1_024} KiB`);
  }
  try {
    return JSON.parse(source);
  } catch {
    throw new Error(`${label} is not valid JSON`);
  }
}

function resolveGitHubRepository(explicit) {
  const configured = explicit?.trim() || process.env.GITHUB_REPOSITORY?.trim();
  if (configured) return configured;
  let remote;
  try {
    remote = run("git", ["remote", "get-url", "origin"]);
  } catch {
    throw new Error(
      "Pass --github-repository owner/repo; no origin remote is configured.",
    );
  }
  const match =
    /github\.com[:/]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/u.exec(
      remote,
    );
  if (!match) {
    throw new Error(
      "Pass --github-repository owner/repo; origin is not a github.com remote.",
    );
  }
  return `${match[1]}/${match[2]}`;
}

function requireGitHubToken() {
  const token =
    process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim();
  if (!token) {
    throw new Error(
      "GITHUB_TOKEN or GH_TOKEN is required to verify remote release evidence.",
    );
  }
  return token;
}

async function main() {
  const values = parseArguments(process.argv.slice(2));
  const changedPaths = run("git", ["diff", "--name-only", "HEAD", "--"]);
  if (changedPaths) {
    throw new Error(
      "Tracked worktree changes exist; commit them before verifying external release evidence.",
    );
  }
  const commit = run("git", ["rev-parse", "HEAD"]);
  const [evidence, regionalPromotion] = await Promise.all([
    readJson(values.get("evidence"), "external evidence", 128 * 1_024),
    readJson(
      values.get("regional-promotion"),
      "regional promotion evidence",
      64 * 1_024,
    ),
  ]);
  const report = createExternalReleaseGateReport(
    evidence,
    regionalPromotion,
    commit,
  );
  const repository = resolveGitHubRepository(values.get("github-repository"));
  const token = requireGitHubToken();
  const githubVerification = await verifyGitHubReleaseEvidence(report, {
    repository,
    token,
    apiBaseUrl: process.env.GITHUB_API_URL?.trim() || "https://api.github.com",
    serverUrl: process.env.GITHUB_SERVER_URL?.trim() || "https://github.com",
  });
  const verifiedReport = { ...report, githubVerification };
  const path = outputPath(values.get("output"));
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(verifiedReport, null, 2)}\n`, {
    flag: "wx",
  });
  console.log(
    `External release gates: revision=${report.candidate.commit}; ` +
      `repository=${repository}; decision=${report.decision}; ` +
      `report=${relative(root, path)}`,
  );
  console.log("Final manual Go/No-Go approval is still required.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
