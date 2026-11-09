import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  createMigrationLedgerReport,
  inspectMigrations,
} from "../src/lib/database/migration-ledger.mjs";

/* oxlint-disable no-console -- this verifier intentionally writes CLI output */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDirectory = join(root, "migrations");
const output = join(root, ".next/migration-ledger-report.json");

async function main() {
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
  if (!inspection.ok) {
    for (const problem of inspection.problems) console.error(problem);
    process.exitCode = 1;
    return;
  }

  const report = createMigrationLedgerReport(inspection.migrations);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `Migration ledger: ${report.count} files; report=${relative(root, output)}`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
