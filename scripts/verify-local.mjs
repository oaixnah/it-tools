import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/* oxlint-disable no-console -- this verifier intentionally writes CLI output */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";

const MODE_DEFINITIONS = {
  quick: {
    description:
      "lint, formatting, architecture boundaries, unit/component tests, and documentation checks",
    commands: [
      ["lint"],
      ["format:check"],
      ["architecture:check"],
      ["test:unit"],
      ["test:component"],
      ["docs:check"],
    ],
  },
  ci: {
    description:
      "CI quality sequence: lint, formatting, docs, architecture boundaries, coverage, production build, deployment contract, migrations, and release report",
    commands: [
      ["lint"],
      ["format:check"],
      ["docs:check"],
      ["architecture:check"],
      ["test:coverage"],
      ["build"],
      ["deployment:check"],
      ["migrations:check"],
      ["release:report"],
    ],
  },
  delivery: {
    description:
      "quick plus deployment contract, migration ledger, and production build",
    extends: "quick",
    commands: [["deployment:check"], ["migrations:check"], ["build"]],
  },
  module: {
    description: "delivery plus the full production PWA suite",
    extends: "delivery",
    commands: [["test:e2e:pwa"]],
  },
  release: {
    description:
      "module plus clean-worktree deployment and release candidate reports",
    extends: "module",
    commands: [["deployment:check"], ["release:report"]],
  },
};

export function resolveCommands(mode) {
  const definition = MODE_DEFINITIONS[mode];
  if (!definition) throw new Error(`Unknown verification mode: ${mode}`);
  const inherited = definition.extends
    ? resolveCommands(definition.extends)
    : [];

  return [
    ...inherited,
    ...definition.commands.map(([script]) => ({
      command: pnpm,
      args: ["run", script],
      label: script,
    })),
  ];
}

function formatStep(step) {
  return [step.command, ...step.args].join(" ");
}

export function parseArgs(argv) {
  return {
    dryRun: argv.includes("--dry-run"),
    help: argv.includes("--help") || argv.includes("-h"),
    mode: argv.find((argument) => !argument.startsWith("-")),
  };
}

function printHelp() {
  console.log(`Usage: node scripts/verify-local.mjs <mode> [--dry-run] [--help]

Modes:
  quick     ${MODE_DEFINITIONS.quick.description}
  ci        ${MODE_DEFINITIONS.ci.description}
  delivery  ${MODE_DEFINITIONS.delivery.description}
  module    ${MODE_DEFINITIONS.module.description}
  release   ${MODE_DEFINITIONS.release.description}

Examples:
  pnpm verify:quick
  pnpm verify:ci -- --dry-run
  pnpm verify:release`);
}

function getGitOutput(args) {
  const result = spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(result.stderr.trim() || "git command failed");
  }

  return result.stdout.trim();
}

function assertCleanTrackedWorktree() {
  const tracked = getGitOutput([
    "status",
    "--porcelain",
    "--untracked-files=no",
  ]);

  if (tracked) {
    throw new Error(
      "verify:release requires a clean tracked worktree. Commit or stash changes first.",
    );
  }

  const untracked = getGitOutput([
    "ls-files",
    "--others",
    "--exclude-standard",
  ]);

  if (untracked) {
    const paths = untracked.split("\n");
    const preview = paths.slice(0, 5).join(", ");
    const suffix = paths.length > 5 ? `, and ${paths.length - 5} more` : "";
    console.warn(
      `verify:release: untracked files are excluded from release evidence: ${preview}${suffix}`,
    );
  }
}

function runStep(step, index, total) {
  const startedAt = Date.now();
  console.log(`\n[${index}/${total}] ${formatStep(step)}`);

  const result = spawnSync(step.command, step.args, {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);

  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.error(
      `\n[${index}/${total}] FAILED after ${seconds}s: ${formatStep(step)}`,
    );
    return false;
  }

  console.log(`[${index}/${total}] passed in ${seconds}s`);
  return true;
}

function main() {
  const { dryRun, help, mode } = parseArgs(process.argv.slice(2));

  if (help || !mode) {
    printHelp();
    process.exitCode = help ? 0 : 1;
    return;
  }

  if (!MODE_DEFINITIONS[mode]) {
    console.error(`Unknown verification mode: ${mode}`);
    printHelp();
    process.exitCode = 1;
    return;
  }

  const steps = resolveCommands(mode);
  console.log(`verify:${mode} - ${MODE_DEFINITIONS[mode].description}`);
  console.log(`Steps: ${steps.length}`);

  if (dryRun) {
    for (const step of steps) console.log(`  ${formatStep(step)}`);
    return;
  }

  try {
    if (mode === "release") assertCleanTrackedWorktree();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
    return;
  }

  const startedAt = Date.now();
  for (const [index, step] of steps.entries()) {
    if (!runStep(step, index + 1, steps.length)) {
      process.exitCode = 1;
      return;
    }
  }

  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\nverify:${mode} passed (${seconds}s).`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
