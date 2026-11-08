import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/* oxlint-disable no-console -- this verifier intentionally writes CLI output */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const lineLimits = new Map([
  ["docs/active-development.md", 80],
  ["docs/development-progress.md", 200],
]);
const requiredProgressReferences = [
  "src/lib/tools/registry.ts",
  "config/pwa-budget.json",
  ".next/pwa-budget-report.json",
];

function countLines(source) {
  if (source.length === 0) return 0;
  return source.split("\n").length - (source.endsWith("\n") ? 1 : 0);
}

async function readOptionalJson(path) {
  try {
    return JSON.parse(await readFile(join(root, path), "utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`${path} is not valid JSON.`);
    }
    if (error && error.code === "ENOENT") return null;
    throw error;
  }
}

function parseNumber(value) {
  return Number(value.replaceAll(",", ""));
}

export async function checkDocMetrics() {
  const problems = [];
  const notes = [];
  const sources = new Map();

  for (const file of lineLimits.keys()) {
    sources.set(file, await readFile(join(root, file), "utf8"));
  }

  const registrySource = await readFile(
    join(root, "src/lib/tools/registry.ts"),
    "utf8",
  );
  const registryCount = (registrySource.match(/defineTool\(/g) ?? []).length;
  const pwaReport = await readOptionalJson(".next/pwa-budget-report.json");

  for (const [file, limit] of lineLimits) {
    const source = sources.get(file);
    const lines = countLines(source);

    if (lines > limit) {
      problems.push(`${file} has ${lines} lines; limit is ${limit}.`);
    }

    const toolCount = /当前注册\s+(\d+)\s+个本地工具/.exec(source);
    if (toolCount && Number(toolCount[1]) !== registryCount) {
      problems.push(
        `${file} declares ${toolCount[1]} tools; registry has ${registryCount}.`,
      );
    }

    const pwaMetrics = [
      ...source.matchAll(/(\d[\d,]*)\s*条[、,]\s*([\d,]+)\s*字节/g),
    ];
    if (pwaMetrics.length > 0 && !pwaReport) {
      notes.push(
        `${file} contains PWA metrics; .next/pwa-budget-report.json is unavailable.`,
      );
    }

    if (pwaReport) {
      for (const match of pwaMetrics) {
        const entries = parseNumber(match[1]);
        const bytes = parseNumber(match[2]);
        if (
          entries !== pwaReport.current?.entries ||
          bytes !== pwaReport.current?.bytes
        ) {
          problems.push(
            `${file} declares PWA ${entries} entries/${bytes} bytes; report has ${pwaReport.current?.entries}/${pwaReport.current?.bytes}.`,
          );
        }
      }
    }
  }

  const progress = sources.get("docs/development-progress.md");
  for (const reference of requiredProgressReferences) {
    if (!progress.includes(reference)) {
      problems.push(
        `docs/development-progress.md must reference ${reference}.`,
      );
    }
  }

  return { problems, notes, registryCount, pwaReport };
}

async function main() {
  const { problems, notes, registryCount, pwaReport } = await checkDocMetrics();

  for (const note of notes) console.warn(`docs:check: ${note}`);

  if (problems.length > 0) {
    for (const problem of problems) console.error(`docs:check: ${problem}`);
    process.exitCode = 1;
    return;
  }

  const pwa = pwaReport
    ? `${pwaReport.current?.entries} entries/${pwaReport.current?.bytes} bytes`
    : "report unavailable";
  console.log(
    `docs:check passed: registry=${registryCount} tools; PWA=${pwa}; active/progress limits hold.`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
