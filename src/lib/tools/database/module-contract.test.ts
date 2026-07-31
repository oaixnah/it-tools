import { describe, expect, it } from "vitest";

import { pwaOnDemandAssets } from "@/lib/pwa/config";
import { getHistoryPolicy } from "@/lib/workspace/history-policy";
import {
  getRelatedTools,
  getTool,
  getToolPrivacyCopy,
  toolCategories,
} from "../registry";
import { searchTools } from "../search";
import { maximumConnectionStringInputBytes } from "../database-connection/transform";
import { maximumDdlColumns } from "../database-ddl/transform";
import {
  defaultRowsPerStatement,
  maximumDataToSqlCells,
  maximumDataToSqlColumns,
  maximumDataToSqlInputBytes,
  maximumDataToSqlOutputBytes,
  maximumDataToSqlRows,
  maximumRowsPerStatement,
} from "../data-to-sql/transform";
import { tabularWorkerUrl } from "../tabular/types";
import {
  quoteDatabaseIdentifier,
  validateDatabaseIdentifier,
} from "./identifiers";
import { databaseDialectLabels, databaseDialects } from "./types";

const databaseTools = [
  {
    slug: "database-connection-inspector",
    search: { en: "connection string", zh: "数据库连接串" },
    capabilities: ["offline", "file-input", "file-output", "history"],
    related: [
      "sql-ddl-generator",
      "data-to-sql",
      "env-inspector",
      "code-formatter",
      "csv-viewer",
    ],
    ports: [
      ["input", "database connection string"],
      ["output", "redacted database connection report"],
    ],
  },
  {
    slug: "sql-ddl-generator",
    search: { en: "CREATE TABLE", zh: "建表" },
    capabilities: ["offline", "file-output", "history"],
    related: [
      "database-connection-inspector",
      "data-to-sql",
      "code-formatter",
      "csv-viewer",
    ],
    ports: [["output", "sql ddl"]],
  },
  {
    slug: "data-to-sql",
    search: { en: "CSV to SQL", zh: "批量插入" },
    capabilities: ["offline", "file-input", "file-output", "history"],
    related: [
      "sql-ddl-generator",
      "database-connection-inspector",
      "csv-viewer",
      "code-formatter",
    ],
    ports: [
      ["input", "csv tsv or json data"],
      ["output", "sql insert"],
    ],
  },
] as const;

describe("database text foundations module contracts", () => {
  it("keeps the governed category and five shared dialects", () => {
    expect(toolCategories["database-devops"].name).toEqual({
      zh: "数据库与 DevOps",
      en: "Database & DevOps",
    });
    expect(databaseDialects).toEqual([
      "postgresql",
      "mysql",
      "mariadb",
      "sqlite",
      "sqlserver",
    ]);
    expect(databaseDialectLabels).toEqual({
      postgresql: "PostgreSQL",
      mysql: "MySQL",
      mariadb: "MariaDB",
      sqlite: "SQLite",
      sqlserver: "SQL Server",
    });
  });

  it.each(databaseTools)(
    "keeps $slug local, secret, session-only, and bilingually discoverable",
    ({ slug, search, capabilities, related, ports }) => {
      const tool = getTool(slug);
      expect(tool).toMatchObject({
        category: "database-devops",
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
        capabilities,
      });
      expect(tool).toBeDefined();
      if (!tool) throw new Error(`Missing registered tool: ${slug}`);
      expect(getHistoryPolicy(tool.sensitivity)).toEqual({
        persistence: "session",
        requiresConfirmation: true,
      });
      expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
        "Execution history is off by default",
      );
      expect(getRelatedTools(tool).map((item) => item.slug)).toEqual(related);
      expect(
        tool.workspace.ports.map((port) => [port.direction, port.format]),
      ).toEqual(ports);
      expect(searchTools(search.en, "en").map((item) => item.slug)).toContain(
        slug,
      );
      expect(searchTools(search.zh, "zh").map((item) => item.slug)).toContain(
        slug,
      );
    },
  );

  it("keeps identifier validation and quoting consistent across dialects", () => {
    for (const dialect of databaseDialects) {
      expect(validateDatabaseIdentifier("  order  ", dialect, "name")).toEqual({
        ok: true,
        value: "order",
      });
    }
    expect(quoteDatabaseIdentifier('a"b', "postgresql")).toBe('"a""b"');
    expect(quoteDatabaseIdentifier("a`b", "mysql")).toBe("`a``b`");
    expect(quoteDatabaseIdentifier("a`b", "mariadb")).toBe("`a``b`");
    expect(quoteDatabaseIdentifier('a"b', "sqlite")).toBe('"a""b"');
    expect(quoteDatabaseIdentifier("a]b", "sqlserver")).toBe("[a]]b]");
  });

  it("locks shared resource ceilings and cold-start Worker placement", () => {
    expect(maximumConnectionStringInputBytes).toBe(512 * 1024);
    expect(maximumDdlColumns).toBe(256);
    expect(maximumDataToSqlInputBytes).toBe(1024 * 1024);
    expect(maximumDataToSqlOutputBytes).toBe(8 * 1024 * 1024);
    expect(maximumDataToSqlColumns).toBe(256);
    expect(maximumDataToSqlRows).toBe(10_000);
    expect(maximumDataToSqlCells).toBe(1_000_000);
    expect(defaultRowsPerStatement).toBe(100);
    expect(maximumRowsPerStatement).toBe(1_000);
    expect(tabularWorkerUrl).toBe("/workers/tabular.worker.js");
    expect(pwaOnDemandAssets).not.toContain(tabularWorkerUrl);
  });
});
