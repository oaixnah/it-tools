import { readFile, readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  applyMigrationPlan,
  createBaselineEntries,
  inspectMigrations,
  migrationLedgerInsertSql,
  planMigrationRun,
  schemaMigrationTableSql,
} from "../src/lib/database/migration-ledger.mjs";

/* oxlint-disable no-console -- this command intentionally writes CLI output */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDirectory = join(root, "migrations");
const advisoryLockKey = "it_tools_schema_migration";

const usage = `Usage: node scripts/apply-migrations.mjs [--dry-run | --apply] [options]

Options:
  --apply                     Apply pending migrations. Requires DATABASE_URL.
  --dry-run                   Show pending migrations without writing (default).
  --baseline-through <n>      Record existing files 1..n as applied without executing.
                              Requires --apply; use only for an already-provisioned database.
  --allow-production          Required with --apply when NODE_ENV=production.
  --help                      Show this help.`;

function parseArguments(argv) {
  const options = {
    apply: false,
    allowProduction: false,
    baselineThrough: null,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--") continue;
    if (argument === "--help" || argument === "-h") {
      options.help = true;
    } else if (argument === "--apply") {
      options.apply = true;
    } else if (argument === "--dry-run") {
      options.apply = false;
    } else if (argument === "--allow-production") {
      options.allowProduction = true;
    } else if (argument === "--baseline-through") {
      const value = argv[index + 1];
      if (!value || !/^[1-9]\d*$/u.test(value)) {
        throw new Error("--baseline-through requires a positive integer.");
      }
      options.baselineThrough = Number(value);
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  return options;
}

async function readMigrations() {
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
    throw new Error(inspection.problems.join("\n"));
  }
  return inspection.migrations;
}

async function readApplied(client) {
  const result = await client.query(
    'SELECT "version", "name", "checksum" FROM "schema_migration" ORDER BY "version"',
  );
  return result.rows.map((row) => ({
    version: Number(row.version),
    name: String(row.name),
    checksum: String(row.checksum),
  }));
}

async function connection() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  const { Client } = await import("pg");
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

async function dryRun(migrations) {
  const client = await connection();
  try {
    let applied = [];
    if (client) {
      const table = await client.query(
        "SELECT to_regclass('public.schema_migration') AS name",
      );
      if (table.rows[0]?.name) applied = await readApplied(client);
    } else {
      console.log(
        "DATABASE_URL is not set; showing all migrations as pending.",
      );
    }

    const plan = planMigrationRun(migrations, applied);
    if (!plan.ok) throw new Error(plan.problems.join("\n"));
    console.log(
      `Pending migrations: ${
        plan.pending.map((migration) => migration.version).join(", ") || "none"
      }`,
    );
  } finally {
    await client?.end();
  }
}

async function apply(migrations, options) {
  if (process.env.NODE_ENV === "production" && !options.allowProduction) {
    throw new Error("--allow-production is required for production.");
  }
  const client = await connection();
  if (!client) throw new Error("DATABASE_URL is required for --apply.");

  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [
      advisoryLockKey,
    ]);
    try {
      await client.query(schemaMigrationTableSql);
      const applied = await readApplied(client);

      if (options.baselineThrough !== null) {
        const entries = createBaselineEntries(
          migrations,
          options.baselineThrough,
        );
        for (const entry of entries) {
          await client.query(
            `${migrationLedgerInsertSql} ON CONFLICT ("version") DO NOTHING`,
            [entry.version, entry.name, entry.checksum],
          );
        }
        console.log(
          `Baseline recorded through migration ${options.baselineThrough}.`,
        );
        return;
      }

      const plan = planMigrationRun(migrations, applied);
      if (!plan.ok) throw new Error(plan.problems.join("\n"));
      if (plan.pending.length === 0) {
        console.log("Database is up to date.");
        return;
      }

      await applyMigrationPlan(client, plan.pending);
      console.log(
        `Applied migrations: ${plan.pending
          .map((migration) => migration.version)
          .join(", ")}`,
      );
    } finally {
      await client.query("SELECT pg_advisory_unlock(hashtext($1))", [
        advisoryLockKey,
      ]);
    }
  } finally {
    await client.end();
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(usage);
    return;
  }

  const migrations = await readMigrations();
  if (options.baselineThrough !== null && !options.apply) {
    throw new Error("--baseline-through requires --apply.");
  }
  if (
    options.baselineThrough !== null &&
    options.baselineThrough > migrations.length
  ) {
    throw new Error(`--baseline-through cannot exceed ${migrations.length}.`);
  }

  if (options.apply) await apply(migrations, options);
  else await dryRun(migrations);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
