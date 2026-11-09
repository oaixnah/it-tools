import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { verifyRegionalDeployment } from "../src/lib/deployment/regional-smoke.mjs";

/* oxlint-disable no-console -- this command reports sanitized smoke evidence */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function outputPath(region) {
  const candidate = resolve(
    root,
    process.env.REGIONAL_SMOKE_OUTPUT?.trim() ||
      `.next/regional-smoke-${region}.json`,
  );
  const nextRoot = join(root, ".next");
  const withinNext = relative(nextRoot, candidate);
  if (
    isAbsolute(withinNext) ||
    withinNext === "" ||
    withinNext.startsWith("..")
  ) {
    throw new Error("REGIONAL_SMOKE_OUTPUT must be a file beneath .next/");
  }
  return candidate;
}

async function readPlan() {
  const candidate = process.env.REGIONAL_SMOKE_PLAN?.trim();
  if (!candidate) return undefined;
  const path = resolve(root, candidate);
  const source = await readFile(path, "utf8");
  if (Buffer.byteLength(source) > 64 * 1_024) {
    throw new Error("REGIONAL_SMOKE_PLAN exceeds 64 KiB");
  }
  try {
    return JSON.parse(source);
  } catch {
    throw new Error("REGIONAL_SMOKE_PLAN is not valid JSON");
  }
}

async function main() {
  const region = required("REGIONAL_SMOKE_REGION");
  const report = await verifyRegionalDeployment({
    baseUrl: required("REGIONAL_SMOKE_BASE_URL"),
    region,
    revision: required("REGIONAL_SMOKE_REVISION"),
    readinessSecret: required("REGIONAL_SMOKE_READINESS_SECRET"),
    forbiddenOrigin: process.env.REGIONAL_SMOKE_FORBIDDEN_ORIGIN?.trim(),
    plan: await readPlan(),
  });
  const path = outputPath(region);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `Regional smoke: region=${report.region}; revision=${report.revision}; ` +
      `mode=${report.evidenceMode}; paths=${report.checkedPaths.length}; ` +
      `report=${relative(root, path)}`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
