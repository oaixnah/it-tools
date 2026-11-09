import { createHash } from "node:crypto";

const migrationFilePattern = /^(\d{3})-([a-z0-9]+(?:-[a-z0-9]+)*)\.sql$/u;
const transactionStartPattern = /^\s*BEGIN\s*;\s*/iu;
const transactionEndPattern = /\s*COMMIT\s*;\s*$/iu;
const destructivePattern = /\bDROP\s+(?:DATABASE|SCHEMA)\b/iu;

export const schemaMigrationTableSql = `CREATE TABLE IF NOT EXISTS "schema_migration" (
  "version" integer PRIMARY KEY,
  "name" text NOT NULL,
  "checksum" text NOT NULL CHECK ("checksum" ~ '^[a-f0-9]{64}$'),
  "applied_at" timestamptz NOT NULL DEFAULT now()
);`;

export const migrationLedgerInsertSql =
  'INSERT INTO "schema_migration" ("version", "name", "checksum") VALUES ($1, $2, $3)';

export function checksumSql(source) {
  return createHash("sha256").update(source, "utf8").digest("hex");
}

export function parseMigrationFileName(fileName) {
  const match = migrationFilePattern.exec(fileName);
  if (!match) return null;
  return {
    version: Number(match[1]),
    name: match[2],
  };
}

export function stripTransactionWrapper(source) {
  const start = transactionStartPattern.exec(source);
  const end = transactionEndPattern.exec(source);
  if (!start || !end || end.index < start[0].length) {
    throw new Error("migration must start with BEGIN; and end with COMMIT;");
  }
  return source.slice(start[0].length, end.index).trim();
}

export function inspectMigrations(files) {
  const problems = [];
  const migrations = [];
  const versions = new Set();

  for (const file of files) {
    const parsed = parseMigrationFileName(file.fileName);
    if (!parsed) {
      problems.push(
        `${file.fileName}: expected a 3-digit version and kebab-case name`,
      );
      continue;
    }
    if (versions.has(parsed.version)) {
      problems.push(`${file.fileName}: duplicate version ${parsed.version}`);
      continue;
    }
    versions.add(parsed.version);

    if (!transactionStartPattern.test(file.sql)) {
      problems.push(`${file.fileName}: must start with BEGIN;`);
    }
    if (!transactionEndPattern.test(file.sql)) {
      problems.push(`${file.fileName}: must end with COMMIT;`);
    }
    if (destructivePattern.test(file.sql)) {
      problems.push(`${file.fileName}: must not drop databases or schemas`);
    }

    migrations.push({
      version: parsed.version,
      name: parsed.name,
      fileName: file.fileName,
      sha256: checksumSql(file.sql),
      bytes: Buffer.byteLength(file.sql, "utf8"),
      sql: file.sql,
    });
  }

  migrations.sort((left, right) => left.version - right.version);
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      problems.push(
        `expected migration version ${index + 1}, found ${migration.version}`,
      );
    }
  });

  return {
    ok: problems.length === 0,
    problems,
    migrations,
  };
}

export function planMigrationRun(migrations, applied) {
  const problems = [];
  const byVersion = new Map(
    migrations.map((migration) => [migration.version, migration]),
  );
  const appliedByVersion = new Map();

  for (const entry of applied) {
    const migration = byVersion.get(entry.version);
    if (!migration) {
      problems.push(
        `database records migration ${entry.version}, but no matching file exists`,
      );
      continue;
    }
    if (entry.checksum !== migration.sha256) {
      problems.push(
        `migration ${entry.version} checksum differs from the applied ledger`,
      );
    }
    if (entry.name !== migration.name) {
      problems.push(
        `migration ${entry.version} name differs from the applied ledger`,
      );
    }
    appliedByVersion.set(entry.version, migration);
  }

  const pending = migrations.filter(
    (migration) => !appliedByVersion.has(migration.version),
  );

  return {
    ok: problems.length === 0,
    problems,
    pending,
  };
}

export function createMigrationLedgerReport(migrations) {
  return {
    schemaVersion: 1,
    ok: true,
    count: migrations.length,
    migrations: migrations.map((migration) => ({
      version: migration.version,
      name: migration.name,
      fileName: migration.fileName,
      sha256: migration.sha256,
      bytes: migration.bytes,
    })),
  };
}

export function createBaselineEntries(migrations, throughVersion) {
  return migrations
    .filter((migration) => migration.version <= throughVersion)
    .map((migration) => ({
      version: migration.version,
      name: migration.name,
      checksum: migration.sha256,
    }));
}

export async function applyMigrationPlan(client, pending) {
  for (const migration of pending) {
    await client.query("BEGIN");
    try {
      await client.query(stripTransactionWrapper(migration.sql));
      await client.query(migrationLedgerInsertSql, [
        migration.version,
        migration.name,
        migration.sha256,
      ]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
}
