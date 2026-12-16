import { execFileSync } from "node:child_process";
import { readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/* oxlint-disable no-console -- this build reporter intentionally writes CI output */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = join(root, "config/pwa-budget.json");
const precacheManifestPath = join(root, ".next/pwa-precache-manifest.json");
const reportPath = join(root, ".next/pwa-budget-report.json");
const precacheManifestSchemaVersion = 1;

const fullCommitPattern = /^[0-9a-f]{40}$/;

export function parsePwaPrecacheManifest(
  source,
  sourceLabel = precacheManifestPath,
) {
  let manifest;
  try {
    manifest = JSON.parse(source);
  } catch (error) {
    throw new Error(
      `Unable to parse PWA precache manifest ${sourceLabel}: ${error instanceof Error ? error.message : error}`,
    );
  }
  if (
    !manifest ||
    typeof manifest !== "object" ||
    Array.isArray(manifest) ||
    manifest.schemaVersion !== precacheManifestSchemaVersion
  ) {
    throw new Error(
      `Unsupported PWA precache manifest schema in ${sourceLabel}: expected schemaVersion ${precacheManifestSchemaVersion}.`,
    );
  }
  if (!Array.isArray(manifest.entries) || manifest.entries.length === 0) {
    throw new Error(`No precache entries found in ${sourceLabel}`);
  }

  const seen = new Set();
  return manifest.entries.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(
        `Invalid PWA precache manifest entry at index ${index} in ${sourceLabel}.`,
      );
    }
    const { url, revision } = entry;
    if (
      typeof url !== "string" ||
      !url.startsWith("/") ||
      url.startsWith("//") ||
      url.split("/").includes("..")
    ) {
      throw new Error(
        `Invalid PWA precache URL at index ${index} in ${sourceLabel}: ${String(url)}`,
      );
    }
    if (
      !Object.hasOwn(entry, "revision") ||
      (revision !== null && typeof revision !== "string")
    ) {
      throw new Error(
        `Invalid PWA precache revision at index ${index} in ${sourceLabel}.`,
      );
    }
    if (seen.has(url)) {
      throw new Error(`Duplicate PWA precache URL in ${sourceLabel}: ${url}`);
    }
    seen.add(url);
    return { url, revision };
  });
}

function readGitCommit() {
  return execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function readEnvironmentCommit(env) {
  for (const name of ["IT_TOOLS_APP_REVISION", "GITHUB_SHA"]) {
    const value = env[name]?.trim();
    if (value && fullCommitPattern.test(value)) return value;
  }
  return null;
}

export function resolvePwaReportCommit({
  env = process.env,
  runGit = readGitCommit,
} = {}) {
  try {
    const commit = runGit().trim();
    if (fullCommitPattern.test(commit)) return commit;
  } catch {
    // Container builds exclude .git and do not install git; prefer build metadata.
  }
  const environmentCommit = readEnvironmentCommit(env);
  if (environmentCommit) return environmentCommit;
  throw new Error(
    "Unable to resolve commit for PWA budget report; git is unavailable and neither IT_TOOLS_APP_REVISION nor GITHUB_SHA is a 40-character commit hash.",
  );
}

function assess(value, thresholds) {
  if (value > thresholds.hard) return "hard";
  if (value > thresholds.warning) return "warning";
  if (value > thresholds.target) return "headroom";
  return "target";
}

function resolvePrecacheFile(url) {
  if (url.startsWith("/_next/")) {
    return join(root, ".next", url.slice("/_next/".length));
  }

  if (url.startsWith("/workers/")) {
    return join(root, "public", url);
  }

  const route = url === "/" ? "index" : url.slice(1);
  return join(root, ".next/server/app", `${route}.html`);
}

export async function createPwaBudgetReport() {
  const [configText, manifestText] = await Promise.all([
    readFile(configPath, "utf8"),
    readFile(precacheManifestPath, "utf8"),
  ]);
  const config = JSON.parse(configText);
  const precacheEntries = parsePwaPrecacheManifest(
    manifestText,
    precacheManifestPath,
  );
  const urls = precacheEntries.map((entry) => entry.url);

  const sizes = await Promise.all(
    urls.map(async (url) => ({
      url,
      bytes: (await stat(resolvePrecacheFile(url))).size,
    })),
  );
  const entries = urls.length;
  const bytes = sizes.reduce((total, item) => total + item.bytes, 0);
  const entryStatus = assess(entries, config.thresholds.entries);
  const byteStatus = assess(bytes, config.thresholds.bytes);
  const governanceRequired =
    entryStatus === "warning" || byteStatus === "warning";
  const hardLimitExceeded = entryStatus === "hard" || byteStatus === "hard";
  const report = {
    schemaVersion: config.schemaVersion,
    commit: resolvePwaReportCommit(),
    baseline: config.baseline,
    current: { entries, bytes },
    delta: {
      entries: entries - config.baseline.entries,
      bytes: bytes - config.baseline.bytes,
    },
    thresholds: config.thresholds,
    status: {
      entries: entryStatus,
      bytes: byteStatus,
      governanceRequired,
      hardLimitExceeded,
    },
    largest: sizes
      .toSorted((left, right) => right.bytes - left.bytes)
      .slice(0, 12),
  };

  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

function formatBytes(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
}

async function main() {
  const report = await createPwaBudgetReport();
  const entryDelta =
    report.delta.entries >= 0
      ? `+${report.delta.entries}`
      : String(report.delta.entries);
  const byteDelta =
    report.delta.bytes >= 0
      ? `+${formatBytes(report.delta.bytes)}`
      : `-${formatBytes(Math.abs(report.delta.bytes))}`;

  console.log(
    `PWA budget: ${report.current.entries} entries (${entryDelta}), ` +
      `${formatBytes(report.current.bytes)} (${byteDelta})`,
  );
  console.log(
    `PWA status: entries=${report.status.entries}, bytes=${report.status.bytes}; ` +
      `report=.next/pwa-budget-report.json`,
  );

  if (report.status.governanceRequired) {
    console.warn(
      "PWA governance warning: record a module-level governance task in the active handoff.",
    );
  }
  if (report.status.hardLimitExceeded) {
    throw new Error("PWA hard budget exceeded");
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
