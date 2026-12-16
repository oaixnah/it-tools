import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import GithubSlugger from "github-slugger";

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
const markdownRoots = [
  "README.md",
  "AGENTS.md",
  "docs",
  "deploy",
  ".opencode/skills",
];
const linkPattern = /\[[^\]]*\]\(([^)]+)\)/g;
const protocolPattern = /^[a-z][a-z0-9+.-]*:/i;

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

function linesOutsideFences(source) {
  const result = [];
  let inFence = false;

  source.split("\n").forEach((text, index) => {
    if (/^\s*(```|~~~)/.test(text)) {
      inFence = !inFence;
      return;
    }
    if (!inFence) result.push({ number: index + 1, text });
  });

  return result;
}

function headingSlugs(source) {
  const slugger = new GithubSlugger();
  const slugs = new Set();

  for (const { text } of linesOutsideFences(source)) {
    const heading = /^#{1,6}\s+(.*)$/.exec(text);
    if (heading) slugs.add(slugger.slug(heading[1].trim()));

    for (const anchor of text.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)) {
      slugs.add(anchor[1]);
    }
  }

  return slugs;
}

async function listMarkdownFiles() {
  const files = [];

  async function walk(absolutePath, relativePath) {
    const info = await stat(absolutePath);
    if (info.isFile()) {
      if (relativePath.endsWith(".md")) files.push(relativePath);
      return;
    }

    const entries = await readdir(absolutePath, { withFileTypes: true });
    for (const entry of entries) {
      const childAbsolute = join(absolutePath, entry.name);
      const childRelative = join(relativePath, entry.name).replaceAll(
        "\\",
        "/",
      );
      if (entry.isDirectory()) {
        await walk(childAbsolute, childRelative);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        files.push(childRelative);
      }
    }
  }

  for (const markdownRoot of markdownRoots) {
    await walk(join(root, markdownRoot), markdownRoot);
  }

  return files.sort();
}

function decodeLinkPart(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function localLinkTarget(rawTarget) {
  let target = rawTarget.trim();
  if (target.startsWith("<") && target.endsWith(">")) {
    target = target.slice(1, -1);
  }
  target = target.replace(/\s+["'].*$/, "");
  if (!target || target.startsWith("#")) return target;
  if (protocolPattern.test(target)) return null;
  return target;
}

export async function checkDocLinks() {
  const problems = [];
  const slugCache = new Map();
  const files = await listMarkdownFiles();

  async function loadSlugs(file) {
    if (!slugCache.has(file)) {
      slugCache.set(
        file,
        headingSlugs(await readFile(join(root, file), "utf8")),
      );
    }
    return slugCache.get(file);
  }

  for (const file of files) {
    const source = await readFile(join(root, file), "utf8");

    for (const { number, text } of linesOutsideFences(source)) {
      const withoutInlineCode = text.replace(/`[^`]*`/g, "");

      for (const match of withoutInlineCode.matchAll(linkPattern)) {
        const target = localLinkTarget(match[1]);
        if (!target) continue;

        const [filePart = "", anchor] = target.split("#", 2);
        const targetAbsolute = filePart
          ? resolve(root, dirname(file), decodeLinkPart(filePart))
          : join(root, file);
        const targetFile = relative(root, targetAbsolute).replaceAll("\\", "/");

        if (targetFile.startsWith("..")) {
          problems.push(
            `${file}:${number} link points outside the repository: ${match[1]}`,
          );
          continue;
        }

        let info;
        try {
          info = await stat(targetAbsolute);
        } catch {
          problems.push(
            `${file}:${number} link target is missing: ${match[1]}`,
          );
          continue;
        }

        if (!info.isFile()) {
          problems.push(
            `${file}:${number} link target is not a file: ${match[1]}`,
          );
          continue;
        }

        if (anchor) {
          const decodedAnchor = decodeLinkPart(anchor);
          const slugs = await loadSlugs(targetFile);
          if (!slugs.has(decodedAnchor)) {
            problems.push(`${file}:${number} anchor is missing: ${match[1]}`);
          }
        }
      }
    }
  }

  return problems;
}

export async function checkDocMetrics() {
  const problems = [];
  const notes = [];
  const sources = new Map();

  for (const file of lineLimits.keys()) {
    sources.set(file, await readFile(join(root, file), "utf8"));
  }

  await readFile(join(root, "src/lib/tools/registry.ts"), "utf8");
  const toolSlugs = await readOptionalJson(
    "src/lib/shared/generated/tool-slugs.json",
  );
  if (!Array.isArray(toolSlugs)) {
    throw new Error(
      "src/lib/shared/generated/tool-slugs.json must be an array of tool slugs.",
    );
  }
  const registryCount = toolSlugs.length;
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

  problems.push(...(await checkDocLinks()));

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
    `docs:check passed: registry=${registryCount} tools; PWA=${pwa}; active/progress limits hold; markdown links resolve.`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
