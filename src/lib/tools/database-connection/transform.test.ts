import { describe, expect, it } from "vitest";

import {
  inspectConnectionString,
  maximumConnectionStringInputBytes,
  redactConnectionStringInspection,
} from "./transform";
import type { ConnectionStringInspection, DatabaseDialect } from "./types";

function inspect(dialect: DatabaseDialect, source: string) {
  const result = inspectConnectionString({ dialect, source });
  expect(result.ok).toBe(true);
  return (result as { ok: true; value: ConnectionStringInspection }).value;
}

function values(inspection: ConnectionStringInspection) {
  return Object.fromEntries(
    inspection.components.map((component) => [
      component.normalizedKey,
      component.value,
    ]),
  );
}

function codes(inspection: ConnectionStringInspection) {
  return inspection.diagnostics.map((item) => item.code);
}

describe("database connection inspection", () => {
  it("parses a PostgreSQL URI with decoded IPv6, database, and options", () => {
    const inspection = inspect(
      "postgresql",
      "postgresql://alice:p%40ss@[2001:db8::1]:5432/app%20db?sslmode=require&application_name=local",
    );

    expect(inspection.style).toBe("uri");
    expect(values(inspection)).toMatchObject({
      scheme: "postgresql",
      user: "alice",
      password: "p@ss",
      host: "[2001:db8::1]",
      port: "5432",
      dbname: "app db",
      sslmode: "require",
      application_name: "local",
    });
    expect(codes(inspection)).toContain("CONNECTION_EMBEDDED_PASSWORD");
    expect(inspection.summary).toMatchObject({ errors: 0, warnings: 1 });
  });

  it("parses libpq keyword values with quotes, escapes, and duplicate warnings", () => {
    const inspection = inspect(
      "postgresql",
      String.raw`host=localhost port=5432 dbname='app data' user='a\'lice' password='s\\ecret' application_name=one application_name=two`,
    );

    expect(inspection.style).toBe("postgres-keyword");
    expect(inspection.components.map((item) => item.value)).toContain("a'lice");
    expect(inspection.components.map((item) => item.value)).toContain(
      "s\\ecret",
    );
    expect(codes(inspection)).toEqual(
      expect.arrayContaining([
        "CONNECTION_DUPLICATE_KEY",
        "CONNECTION_EMBEDDED_PASSWORD",
      ]),
    );
  });

  it("reports malformed PostgreSQL keyword strings without throwing", () => {
    const inspection = inspect(
      "postgresql",
      "host=localhost dbname='not closed",
    );

    expect(codes(inspection)).toContain("CONNECTION_UNCLOSED_QUOTE");
    expect(inspection.summary.errors).toBe(1);
  });

  it("parses MySQL and MariaDB URIs and diagnoses explicit TLS disablement", () => {
    const mysql = inspect(
      "mysql",
      "mysql://user:secret@db.example:3306/app?ssl-mode=DISABLED",
    );
    const mariadb = inspect(
      "mariadb",
      "mariadb://user@db.example:3307/app?ssl=true",
    );

    expect(values(mysql)).toMatchObject({
      host: "db.example",
      port: "3306",
      database: "app",
    });
    expect(codes(mysql)).toEqual(
      expect.arrayContaining([
        "CONNECTION_EMBEDDED_PASSWORD",
        "CONNECTION_TLS_DISABLED",
      ]),
    );
    expect(values(mariadb)).toMatchObject({
      scheme: "mariadb",
      host: "db.example",
      port: "3307",
      database: "app",
    });
    expect(codes(mariadb)).not.toContain("CONNECTION_TLS_DISABLED");
  });

  it("treats repeated MySQL URI options as errors", () => {
    const inspection = inspect(
      "mysql",
      "mysql://localhost/app?ssl=true&ssl=false",
    );

    expect(
      inspection.diagnostics.find(
        (item) => item.code === "CONNECTION_DUPLICATE_KEY",
      )?.severity,
    ).toBe("error");
  });

  it("rejects invalid percent escapes and multi-host URIs", () => {
    const inspection = inspect(
      "postgresql",
      "postgresql://user@host-a,host-b/app%ZZ",
    );

    expect(codes(inspection)).toEqual(
      expect.arrayContaining([
        "CONNECTION_INVALID_PERCENT_ENCODING",
        "CONNECTION_UNSUPPORTED_MULTI_HOST",
      ]),
    );
  });

  it("rejects mismatched schemes, JDBC forms, and invalid ports", () => {
    expect(codes(inspect("mysql", "postgresql://localhost/app"))).toContain(
      "CONNECTION_UNSUPPORTED_STYLE",
    );
    expect(
      codes(inspect("postgresql", "jdbc:postgresql://localhost/app")),
    ).toContain("CONNECTION_UNSUPPORTED_STYLE");
    expect(codes(inspect("mariadb", "mariadb://localhost:70000/app"))).toEqual(
      expect.arrayContaining([
        "CONNECTION_INVALID_PORT",
        "CONNECTION_INVALID_SYNTAX",
      ]),
    );
  });

  it("accepts SQLite POSIX, Windows, and memory paths as opaque values", () => {
    expect(values(inspect("sqlite", "/var/data/app.db")).path).toBe(
      "/var/data/app.db",
    );
    expect(values(inspect("sqlite", String.raw`C:\data\app.db`)).path).toBe(
      String.raw`C:\data\app.db`,
    );
    expect(values(inspect("sqlite", ":memory:")).path).toBe(":memory:");
    expect(values(inspect("sqlite", " spaced.db ")).path).toBe(" spaced.db ");
  });

  it("parses SQLite file URIs and limits authorities", () => {
    const valid = inspect(
      "sqlite",
      "file://localhost/var/data/app%20db.sqlite?mode=ro&cache=shared",
    );
    const invalid = inspect("sqlite", "file://remote/share/app.db");

    expect(valid.style).toBe("uri");
    expect(values(valid)).toMatchObject({
      authority: "localhost",
      path: "/var/data/app%20db.sqlite",
      mode: "ro",
      cache: "shared",
    });
    expect(codes(invalid)).toContain("CONNECTION_UNSUPPORTED_AUTHORITY");
  });

  it("parses ADO.NET aliases, quoted values, and escaped braces", () => {
    const inspection = inspect(
      "sqlserver",
      'Data Source="tcp:db.example,1433";Initial Catalog={app}}data};UID=alice;PWD="s;cret";Encrypt=True;',
    );

    expect(values(inspection)).toMatchObject({
      server: "tcp:db.example,1433",
      database: "app}data",
      username: "alice",
      password: "s;cret",
      encrypt: "True",
    });
    expect(codes(inspection)).toContain("CONNECTION_EMBEDDED_PASSWORD");
    expect(codes(inspection)).not.toContain(
      "CONNECTION_UNSUPPORTED_MULTI_HOST",
    );
  });

  it("diagnoses SQL Server trust, persistence, TLS, and integrated-auth conflicts", () => {
    const inspection = inspect(
      "sqlserver",
      "Server=localhost;User ID=alice;Password=secret;Integrated Security=SSPI;Encrypt=Optional;TrustServerCertificate=yes;Persist Security Info=true;",
    );

    expect(codes(inspection)).toEqual(
      expect.arrayContaining([
        "CONNECTION_EMBEDDED_PASSWORD",
        "CONNECTION_TLS_DISABLED",
        "CONNECTION_TRUST_BYPASS",
        "CONNECTION_PERSIST_SECURITY_INFO",
        "CONNECTION_IGNORED_CREDENTIALS",
      ]),
    );
  });

  it("reports SQL Server duplicates, unknown options, and unclosed values", () => {
    const duplicate = inspect(
      "sqlserver",
      "Server=one;Data Source=two;Custom Setting=value;",
    );
    const unclosed = inspect("sqlserver", 'Server="not closed');

    expect(codes(duplicate)).toEqual(
      expect.arrayContaining([
        "CONNECTION_DUPLICATE_KEY",
        "CONNECTION_UNKNOWN_OPTION",
      ]),
    );
    expect(codes(unclosed)).toContain("CONNECTION_UNCLOSED_QUOTE");
  });

  it("never copies component values into redacted reports or snapshots", () => {
    const sentinels = [
      "PRIVATE_USER_7e91",
      "PRIVATE_PASSWORD_7e91",
      "private-host-7e91.example",
      "PRIVATE_DATABASE_7e91",
      "PRIVATE_OPTION_7e91",
    ];
    const inspection = inspect(
      "postgresql",
      `postgresql://${sentinels[0]}:${sentinels[1]}@${sentinels[2]}/${sentinels[3]}?application_name=${sentinels[4]}`,
    );
    const redacted = redactConnectionStringInspection(inspection);
    const externalized = `${inspection.report}\n${JSON.stringify(redacted)}`;

    for (const sentinel of sentinels) {
      expect(externalized).not.toContain(sentinel);
    }
    expect(inspection.report).toContain("password=[REDACTED]");
    expect(redacted.components.every((item) => !("value" in item))).toBe(true);
  });

  it("rejects empty, NUL, unsupported dialect, and oversized input", () => {
    expect(
      inspectConnectionString({ dialect: "postgresql", source: " " }),
    ).toMatchObject({ ok: false, error: { code: "EMPTY_INPUT" } });
    expect(
      inspectConnectionString({
        dialect: "postgresql",
        source: "host=local\0host",
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    expect(
      inspectConnectionString({
        dialect: "oracle" as DatabaseDialect,
        source: "host=localhost",
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    expect(
      inspectConnectionString({
        dialect: "sqlite",
        source: "x".repeat(maximumConnectionStringInputBytes + 1),
      }),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
  });
});
