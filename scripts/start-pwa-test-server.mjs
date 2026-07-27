import { spawn, spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const nextBinary = resolve(
  root,
  "node_modules/.bin",
  process.platform === "win32" ? "next.cmd" : "next",
);
const port = process.env.PWA_TEST_PORT ?? "3100";

const workers = spawnSync(
  process.execPath,
  [resolve(root, "scripts/build-workers.mjs")],
  {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  },
);

if (workers.status !== 0) {
  process.exit(workers.status ?? 1);
}

const build = spawnSync(nextBinary, ["build"], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
});

if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

const budget = spawnSync(
  process.execPath,
  [resolve(root, "scripts/report-pwa-budget.mjs")],
  {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  },
);

if (budget.status !== 0) {
  process.exit(budget.status ?? 1);
}

const server = spawn(nextBinary, ["start", "-p", port], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
});

function stop(signal) {
  if (!server.killed) server.kill(signal);
}

process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));
server.on("exit", (code) => process.exit(code ?? 0));
