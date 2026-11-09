import { readFile, readdir } from "node:fs/promises";
import { describe, expect, it } from "vitest";

import {
  applyMigrationPlan,
  createBaselineEntries,
  createMigrationLedgerReport,
  inspectMigrations,
  planMigrationRun,
  stripTransactionWrapper,
} from "./migration-ledger.mjs";

async function realMigrationFiles() {
  const directory = new URL("../../../migrations/", import.meta.url);
  const names = (await readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  return Promise.all(
    names.map(async (fileName) => ({
      fileName,
      sql: await readFile(new URL(fileName, directory), "utf8"),
    })),
  );
}

describe("database migration ledger", () => {
  it("accepts the current migration set with stable checksums", async () => {
    const result = inspectMigrations(await realMigrationFiles());

    expect(result.ok).toBe(true);
    expect(result.problems).toEqual([]);
    expect(result.migrations).toHaveLength(7);
    expect(result.migrations.map((migration) => migration.version)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
    for (const migration of result.migrations) {
      expect(migration.sha256).toMatch(/^[a-f0-9]{64}$/u);
      expect(migration.bytes).toBeGreaterThan(0);
    }
  });

  it("rejects gaps, duplicate versions, malformed names, and unsafe SQL", () => {
    const result = inspectMigrations([
      { fileName: "001-auth.sql", sql: "BEGIN;\nSELECT 1;\nCOMMIT;" },
      { fileName: "001-duplicate.sql", sql: "BEGIN;\nSELECT 2;\nCOMMIT;" },
      {
        fileName: "003-unsafe.sql",
        sql: "BEGIN;\nDROP SCHEMA public;\nCOMMIT;",
      },
      { fileName: "004-missing-transaction.sql", sql: "SELECT 4;" },
      { fileName: "bad-name.sql", sql: "BEGIN;\nSELECT 5;\nCOMMIT;" },
    ]);

    expect(result.ok).toBe(false);
    expect(result.problems).toEqual(
      expect.arrayContaining([
        "001-duplicate.sql: duplicate version 1",
        "003-unsafe.sql: must not drop databases or schemas",
        "004-missing-transaction.sql: must start with BEGIN;",
        "004-missing-transaction.sql: must end with COMMIT;",
        "bad-name.sql: expected a 3-digit version and kebab-case name",
        "expected migration version 2, found 3",
      ]),
    );
  });

  it("strips only the outer transaction wrapper", () => {
    expect(
      stripTransactionWrapper(
        "BEGIN;\n\nCREATE TABLE t (id int);\n\nCOMMIT;\n",
      ),
    ).toBe("CREATE TABLE t (id int);");
    expect(() => stripTransactionWrapper("SELECT 1;")).toThrow(/BEGIN/u);
  });

  it("plans pending migrations and detects ledger drift", async () => {
    const result = inspectMigrations(await realMigrationFiles());
    expect(result.ok).toBe(true);

    expect(planMigrationRun(result.migrations, [])).toMatchObject({
      ok: true,
      pending: result.migrations,
    });

    const first = result.migrations[0]!;
    expect(
      planMigrationRun(result.migrations, [
        {
          version: first.version,
          name: first.name,
          checksum: first.sha256,
        },
      ]).pending.map((migration) => migration.version),
    ).toEqual([2, 3, 4, 5, 6, 7]);

    expect(
      planMigrationRun(result.migrations, [
        {
          version: first.version,
          name: first.name,
          checksum: "0".repeat(64),
        },
      ]),
    ).toMatchObject({ ok: false });
    expect(
      planMigrationRun(result.migrations, [
        { version: 99, name: "missing", checksum: "0".repeat(64) },
      ]),
    ).toMatchObject({ ok: false });
  });

  it("applies each migration and its ledger row in one transaction", async () => {
    const queries: string[] = [];
    const client = {
      async query(text: string) {
        queries.push(text);
        if (text.includes("FAIL")) throw new Error("migration failed");
        return { rows: [] };
      },
    };
    const migration = {
      version: 1,
      name: "test",
      fileName: "001-test.sql",
      sha256: "a".repeat(64),
      bytes: 10,
      sql: "BEGIN;\nSELECT 1;\nCOMMIT;",
    };

    await applyMigrationPlan(client, [migration]);
    expect(queries).toEqual([
      "BEGIN",
      "SELECT 1;",
      'INSERT INTO "schema_migration" ("version", "name", "checksum") VALUES ($1, $2, $3)',
      "COMMIT",
    ]);

    queries.length = 0;
    await expect(
      applyMigrationPlan(client, [
        { ...migration, sql: "BEGIN;\nFAIL;\nCOMMIT;" },
      ]),
    ).rejects.toThrow("migration failed");
    expect(queries).toEqual(["BEGIN", "FAIL;", "ROLLBACK"]);
  });

  it("produces a report and baseline entries without SQL bodies", async () => {
    const result = inspectMigrations(await realMigrationFiles());
    const report = createMigrationLedgerReport(result.migrations);
    const serialized = JSON.stringify(report);

    expect(report).toMatchObject({ schemaVersion: 1, ok: true, count: 7 });
    expect(serialized).not.toContain("CREATE TABLE");
    expect(createBaselineEntries(result.migrations, 3)).toHaveLength(3);
  });
});
