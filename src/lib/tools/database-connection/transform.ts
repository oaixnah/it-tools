import { maximumConfigInputBytes } from "@/lib/tools/config-diagnostics/file";
import {
  buildRedactedConfigReport,
  summarizeConfigDiagnostics,
} from "@/lib/tools/config-diagnostics/report";
import type { ConfigDiagnostic } from "@/lib/tools/config-diagnostics/types";
import type { ToolExecutionResult } from "@/lib/tools/types";

import type {
  ConnectionComponentCategory,
  ConnectionStringComponent,
  ConnectionStringInspection,
  ConnectionStringInspectionRequest,
  ConnectionStringStyle,
  DatabaseDialect,
  RedactedConnectionStringInspection,
} from "./types";

export const maximumConnectionStringInputBytes = maximumConfigInputBytes;

const databaseDialects = new Set<DatabaseDialect>([
  "postgresql",
  "mysql",
  "mariadb",
  "sqlite",
  "sqlserver",
]);

const postgresKnownOptions = new Set([
  "application_name",
  "channel_binding",
  "connect_timeout",
  "dbname",
  "host",
  "hostaddr",
  "options",
  "passfile",
  "password",
  "port",
  "service",
  "sslcert",
  "sslkey",
  "sslmode",
  "sslrootcert",
  "target_session_attrs",
  "user",
]);

const mysqlKnownOptions = new Set([
  "auth-method",
  "compression",
  "connect-timeout",
  "database",
  "password",
  "port",
  "schema",
  "ssl",
  "ssl-ca",
  "ssl-cert",
  "ssl-key",
  "ssl-mode",
  "sslmode",
  "tls",
  "tls-versions",
  "user",
]);

const sqliteKnownOptions = new Set([
  "cache",
  "immutable",
  "mode",
  "nolock",
  "psow",
  "vfs",
]);

const sqlServerAliases = new Map<string, string>([
  ["addr", "server"],
  ["address", "server"],
  ["data source", "server"],
  ["network address", "server"],
  ["server", "server"],
  ["database", "database"],
  ["initial catalog", "database"],
  ["uid", "username"],
  ["user", "username"],
  ["user id", "username"],
  ["password", "password"],
  ["pwd", "password"],
  ["integrated security", "integratedSecurity"],
  ["trusted_connection", "integratedSecurity"],
  ["encrypt", "encrypt"],
  ["trustservercertificate", "trustServerCertificate"],
  ["persist security info", "persistSecurityInfo"],
  ["application name", "applicationName"],
  ["attachdbfilename", "attachDbFilename"],
  ["connect timeout", "connectTimeout"],
  ["connection timeout", "connectTimeout"],
  ["failover partner", "failoverPartner"],
  ["multipleactiveresultsets", "multipleActiveResultSets"],
  ["packet size", "packetSize"],
  ["pooling", "pooling"],
]);

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
): ToolExecutionResult<ConnectionStringInspection> {
  return { ok: false, error: { code, message, path: "source" } };
}

function diagnostic(
  code: string,
  severity: ConfigDiagnostic["severity"],
  message: string,
  path?: string,
): ConfigDiagnostic {
  return { code, severity, message, ...(path ? { path } : {}) };
}

function categoryForKey(
  dialect: DatabaseDialect,
  normalizedKey: string,
): ConnectionComponentCategory {
  if (["host", "hostaddr", "port", "server", "scheme"].includes(normalizedKey))
    return "endpoint";
  if (["database", "dbname", "schema"].includes(normalizedKey))
    return "database";
  if (
    [
      "integratedSecurity",
      "passfile",
      "password",
      "sslcert",
      "sslkey",
      "username",
      "user",
    ].includes(normalizedKey)
  )
    return "authentication";
  if (dialect === "sqlite" && normalizedKey === "path") return "file";
  return "option";
}

function isSensitiveKey(normalizedKey: string) {
  return [
    "passfile",
    "password",
    "sslcert",
    "sslkey",
    "username",
    "user",
  ].includes(normalizedKey);
}

function appendComponent(
  components: ConnectionStringComponent[],
  dialect: DatabaseDialect,
  key: string,
  normalizedKey: string,
  value: string,
) {
  components.push({
    key,
    normalizedKey,
    value,
    category: categoryForKey(dialect, normalizedKey),
    sensitive: isSensitiveKey(normalizedKey),
    sourceOrder: components.length,
  });
}

function hasInvalidPercentEncoding(value: string) {
  for (let index = 0; index < value.length; index += 1) {
    if (
      value[index] === "%" &&
      !/^[0-9A-Fa-f]{2}$/u.test(value.slice(index + 1, index + 3))
    )
      return true;
  }
  return false;
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function booleanValue(value: string) {
  const normalized = value.trim().toLowerCase();
  if (["true", "yes", "1", "sspi"].includes(normalized)) return true;
  if (["false", "no", "0"].includes(normalized)) return false;
  return undefined;
}

function checkEmbeddedPassword(
  components: readonly ConnectionStringComponent[],
  diagnostics: ConfigDiagnostic[],
) {
  if (
    components.some(
      (component) =>
        component.normalizedKey === "password" && component.value !== "",
    )
  ) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_EMBEDDED_PASSWORD",
        "warning",
        "The connection string contains an embedded password.",
        "components.password",
      ),
    );
  }
}

function checkDuplicate(
  normalizedKey: string,
  seen: Set<string>,
  diagnostics: ConfigDiagnostic[],
  severity: ConfigDiagnostic["severity"] = "warning",
) {
  if (seen.has(normalizedKey)) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_DUPLICATE_KEY",
        severity,
        "A connection parameter is specified more than once.",
        `components.${normalizedKey}`,
      ),
    );
  }
  seen.add(normalizedKey);
}

function checkPort(
  value: string,
  diagnostics: ConfigDiagnostic[],
  path = "components.port",
) {
  if (!/^\d+$/u.test(value)) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_INVALID_PORT",
        "error",
        "A port must be an integer from 1 through 65535.",
        path,
      ),
    );
    return;
  }
  const port = Number(value);
  if (port < 1 || port > 65_535) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_INVALID_PORT",
        "error",
        "A port must be an integer from 1 through 65535.",
        path,
      ),
    );
  }
}

function queryComponents(
  dialect: "postgresql" | "mysql" | "mariadb",
  query: string,
  components: ConnectionStringComponent[],
  diagnostics: ConfigDiagnostic[],
) {
  const seen = new Set<string>();
  const known =
    dialect === "postgresql" ? postgresKnownOptions : mysqlKnownOptions;
  for (const [key, value] of new URLSearchParams(query)) {
    const normalizedKey = key.toLowerCase();
    checkDuplicate(
      normalizedKey,
      seen,
      diagnostics,
      dialect === "postgresql" ? "warning" : "error",
    );
    appendComponent(components, dialect, key, normalizedKey, value);
    if (!known.has(normalizedKey)) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_UNKNOWN_OPTION",
          "info",
          "An option is structurally valid but its driver-specific semantics were not evaluated.",
          `components.${normalizedKey}`,
        ),
      );
    }
  }
}

function rawAuthority(source: string) {
  const scheme = source.indexOf("://");
  if (scheme < 0) return "";
  const start = scheme + 3;
  const endCandidates = [
    source.indexOf("/", start),
    source.indexOf("?", start),
    source.indexOf("#", start),
  ].filter((index) => index >= 0);
  return source.slice(
    start,
    endCandidates.length ? Math.min(...endCandidates) : source.length,
  );
}

function inspectServerUri(
  dialect: "postgresql" | "mysql" | "mariadb",
  source: string,
): {
  style: "uri";
  components: ConnectionStringComponent[];
  diagnostics: ConfigDiagnostic[];
} {
  const components: ConnectionStringComponent[] = [];
  const diagnostics: ConfigDiagnostic[] = [];
  const expectedSchemes =
    dialect === "postgresql" ? ["postgres:", "postgresql:"] : [`${dialect}:`];

  if (hasInvalidPercentEncoding(source)) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_INVALID_PERCENT_ENCODING",
        "error",
        "Percent escapes must contain exactly two hexadecimal digits.",
        "source",
      ),
    );
  }

  if (/^jdbc:/iu.test(source)) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_UNSUPPORTED_STYLE",
        "error",
        "JDBC connection strings are outside the version 1 contract.",
        "source",
      ),
    );
    return { style: "uri", components, diagnostics };
  }

  const authority = rawAuthority(source);
  const hostSpec = authority.slice(authority.lastIndexOf("@") + 1);
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    const rawPort = hostSpec.startsWith("[")
      ? /^\[[^\]]+\]:(.*)$/u.exec(hostSpec)?.[1]
      : /^[^:]*:(.*)$/u.exec(hostSpec)?.[1];
    if (rawPort) checkPort(rawPort, diagnostics);
    diagnostics.push(
      diagnostic(
        "CONNECTION_INVALID_SYNTAX",
        "error",
        "The connection URI is malformed.",
        "source",
      ),
    );
    return { style: "uri", components, diagnostics };
  }

  if (!expectedSchemes.includes(url.protocol)) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_UNSUPPORTED_STYLE",
        "error",
        "The URI scheme does not match the selected database family.",
        "source",
      ),
    );
  }

  if (hostSpec.includes(",")) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_UNSUPPORTED_MULTI_HOST",
        "error",
        "Multi-host and load-balanced connection strings are outside the version 1 contract.",
        "components.host",
      ),
    );
  }
  if (url.hash) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_INVALID_FRAGMENT",
        "error",
        "Connection URIs cannot contain a fragment.",
        "source",
      ),
    );
  }

  appendComponent(
    components,
    dialect,
    "scheme",
    "scheme",
    url.protocol.slice(0, -1),
  );
  if (url.username)
    appendComponent(
      components,
      dialect,
      "user",
      "user",
      safeDecode(url.username),
    );
  if (url.password !== "")
    appendComponent(
      components,
      dialect,
      "password",
      "password",
      safeDecode(url.password),
    );
  if (url.hostname)
    appendComponent(
      components,
      dialect,
      "host",
      "host",
      safeDecode(url.hostname),
    );
  else {
    diagnostics.push(
      diagnostic(
        "CONNECTION_MISSING_ENDPOINT",
        "error",
        "A single network host is required by the version 1 contract.",
        "components.host",
      ),
    );
  }
  if (url.port) {
    appendComponent(components, dialect, "port", "port", url.port);
    checkPort(url.port, diagnostics);
  }
  const database = safeDecode(url.pathname.replace(/^\/+/u, ""));
  if (database)
    appendComponent(
      components,
      dialect,
      dialect === "postgresql" ? "dbname" : "database",
      dialect === "postgresql" ? "dbname" : "database",
      database,
    );
  queryComponents(
    dialect,
    url.search.startsWith("?") ? url.search.slice(1) : url.search,
    components,
    diagnostics,
  );
  checkEmbeddedPassword(components, diagnostics);

  const options = new Map(
    components
      .filter((component) => component.category === "option")
      .map((component) => [
        component.normalizedKey,
        component.value.toLowerCase(),
      ]),
  );
  if (
    (dialect === "postgresql" && options.get("sslmode") === "disable") ||
    (dialect !== "postgresql" &&
      (options.get("ssl") === "false" ||
        options.get("tls") === "false" ||
        ["disabled", "disable"].includes(options.get("ssl-mode") ?? "") ||
        ["disabled", "disable"].includes(options.get("sslmode") ?? "")))
  ) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_TLS_DISABLED",
        "warning",
        "Transport encryption is explicitly disabled.",
        "components.tls",
      ),
    );
  }

  return { style: "uri", components, diagnostics };
}

function parsePostgresKeyword(source: string) {
  const components: ConnectionStringComponent[] = [];
  const diagnostics: ConfigDiagnostic[] = [];
  const seen = new Set<string>();
  let index = 0;

  while (index < source.length) {
    while (index < source.length && /\s/u.test(source[index]!)) index += 1;
    if (index >= source.length) break;

    const keyStart = index;
    while (index < source.length && /[A-Za-z0-9_]/u.test(source[index]!))
      index += 1;
    const key = source.slice(keyStart, index);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/u.test(key)) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_INVALID_SYNTAX",
          "error",
          "PostgreSQL keyword parameters require an identifier before the equals sign.",
          "source",
        ),
      );
      break;
    }
    while (index < source.length && /\s/u.test(source[index]!)) index += 1;
    if (source[index] !== "=") {
      diagnostics.push(
        diagnostic(
          "CONNECTION_INVALID_SYNTAX",
          "error",
          "PostgreSQL keyword parameters require an equals sign.",
          `components.${key.toLowerCase()}`,
        ),
      );
      break;
    }
    index += 1;
    while (index < source.length && /\s/u.test(source[index]!)) index += 1;

    let value = "";
    let closed = true;
    if (source[index] === "'") {
      index += 1;
      closed = false;
      while (index < source.length) {
        const character = source[index]!;
        if (character === "\\") {
          index += 1;
          if (index < source.length) value += source[index]!;
          index += 1;
        } else if (character === "'") {
          index += 1;
          closed = true;
          break;
        } else {
          value += character;
          index += 1;
        }
      }
      if (closed && index < source.length && !/\s/u.test(source[index]!)) {
        diagnostics.push(
          diagnostic(
            "CONNECTION_INVALID_SYNTAX",
            "error",
            "Only whitespace may follow a quoted PostgreSQL parameter.",
            `components.${key.toLowerCase()}`,
          ),
        );
        break;
      }
    } else {
      while (index < source.length && !/\s/u.test(source[index]!)) {
        if (source[index] === "\\") {
          index += 1;
          if (index < source.length) value += source[index]!;
          index += 1;
        } else {
          value += source[index]!;
          index += 1;
        }
      }
    }
    if (!closed) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_UNCLOSED_QUOTE",
          "error",
          "A quoted PostgreSQL parameter is not closed.",
          `components.${key.toLowerCase()}`,
        ),
      );
      break;
    }

    const normalizedKey = key.toLowerCase();
    checkDuplicate(normalizedKey, seen, diagnostics);
    appendComponent(components, "postgresql", key, normalizedKey, value);
    if (!postgresKnownOptions.has(normalizedKey)) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_UNKNOWN_OPTION",
          "info",
          "An option is structurally valid but its driver-specific semantics were not evaluated.",
          `components.${normalizedKey}`,
        ),
      );
    }
  }

  const host = components.find(
    (component) => component.normalizedKey === "host",
  );
  const port = components.find(
    (component) => component.normalizedKey === "port",
  );
  if (host?.value.includes(",") || port?.value.includes(",")) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_UNSUPPORTED_MULTI_HOST",
        "error",
        "Multi-host and load-balanced connection strings are outside the version 1 contract.",
        "components.host",
      ),
    );
  }
  if (port && !port.value.includes(",")) checkPort(port.value, diagnostics);
  checkEmbeddedPassword(components, diagnostics);
  if (
    components.some(
      (component) =>
        component.normalizedKey === "sslmode" &&
        component.value.toLowerCase() === "disable",
    )
  ) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_TLS_DISABLED",
        "warning",
        "Transport encryption is explicitly disabled.",
        "components.sslmode",
      ),
    );
  }
  return {
    style: "postgres-keyword" as const,
    components,
    diagnostics,
  };
}

function inspectPostgresql(source: string) {
  if (/^postgres(?:ql)?:\/\//iu.test(source) || /^jdbc:/iu.test(source))
    return inspectServerUri("postgresql", source);
  if (source.includes("=")) return parsePostgresKeyword(source);
  return {
    style: "postgres-keyword" as const,
    components: [] as ConnectionStringComponent[],
    diagnostics: [
      diagnostic(
        "CONNECTION_UNSUPPORTED_STYLE",
        "error",
        "PostgreSQL input must be a connection URI or libpq keyword/value string.",
        "source",
      ),
    ],
  };
}

function inspectSqlite(source: string) {
  const components: ConnectionStringComponent[] = [];
  const diagnostics: ConfigDiagnostic[] = [];
  if (!/^file:/iu.test(source)) {
    if (/^jdbc:/iu.test(source)) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_UNSUPPORTED_STYLE",
          "error",
          "JDBC connection strings are outside the version 1 contract.",
          "source",
        ),
      );
    } else {
      appendComponent(components, "sqlite", "path", "path", source);
    }
    return {
      style: "sqlite-path" as const,
      components,
      diagnostics,
    };
  }

  if (hasInvalidPercentEncoding(source)) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_INVALID_PERCENT_ENCODING",
        "error",
        "Percent escapes must contain exactly two hexadecimal digits.",
        "source",
      ),
    );
  }
  let rest = source.slice(source.indexOf(":") + 1);
  const fragmentIndex = rest.indexOf("#");
  if (fragmentIndex >= 0) {
    rest = rest.slice(0, fragmentIndex);
    diagnostics.push(
      diagnostic(
        "CONNECTION_IGNORED_FRAGMENT",
        "warning",
        "SQLite ignores URI fragments.",
        "source",
      ),
    );
  }
  let authority = "";
  if (rest.startsWith("//")) {
    const relativeEnd = rest.slice(2).search(/[/?]/u);
    const end = relativeEnd < 0 ? -1 : relativeEnd + 2;
    authority = rest.slice(2, end < 0 ? undefined : end);
    rest = end < 0 ? "" : rest.slice(end);
    if (authority && authority.toLowerCase() !== "localhost") {
      diagnostics.push(
        diagnostic(
          "CONNECTION_UNSUPPORTED_AUTHORITY",
          "error",
          "SQLite file URI authority must be empty or localhost.",
          "components.authority",
        ),
      );
    }
    if (authority)
      appendComponent(
        components,
        "sqlite",
        "authority",
        "authority",
        authority,
      );
  }
  const queryIndex = rest.indexOf("?");
  const rawPath = queryIndex < 0 ? rest : rest.slice(0, queryIndex);
  const query = queryIndex < 0 ? "" : rest.slice(queryIndex + 1);
  if (!rawPath && !authority) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_INVALID_SYNTAX",
        "error",
        "A SQLite file URI requires a path or authority.",
        "components.path",
      ),
    );
  } else {
    appendComponent(components, "sqlite", "path", "path", rawPath);
  }
  const seen = new Set<string>();
  for (const [key, value] of new URLSearchParams(query)) {
    const normalizedKey = key.toLowerCase();
    checkDuplicate(normalizedKey, seen, diagnostics);
    appendComponent(components, "sqlite", key, normalizedKey, value);
    if (!sqliteKnownOptions.has(normalizedKey)) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_UNKNOWN_OPTION",
          "info",
          "An option is structurally valid but its SQLite VFS semantics were not evaluated.",
          `components.${normalizedKey}`,
        ),
      );
    }
  }
  return { style: "uri" as const, components, diagnostics };
}

function readAdoNetValue(source: string, start: number) {
  let index = start;
  while (index < source.length && /\s/u.test(source[index]!)) index += 1;
  const opening = source[index];
  if (opening !== "'" && opening !== '"' && opening !== "{") {
    const end = source.indexOf(";", index);
    return {
      ok: true as const,
      value: source.slice(index, end < 0 ? source.length : end).trim(),
      next: end < 0 ? source.length : end + 1,
    };
  }

  const closing = opening === "{" ? "}" : opening;
  index += 1;
  let value = "";
  let closed = false;
  while (index < source.length) {
    const character = source[index]!;
    if (character === closing) {
      if (source[index + 1] === closing) {
        value += closing;
        index += 2;
        continue;
      }
      closed = true;
      index += 1;
      break;
    }
    value += character;
    index += 1;
  }
  if (!closed) return { ok: false as const, next: source.length };
  while (index < source.length && /\s/u.test(source[index]!)) index += 1;
  if (index < source.length && source[index] !== ";")
    return { ok: false as const, next: source.length };
  return {
    ok: true as const,
    value,
    next: source[index] === ";" ? index + 1 : index,
  };
}

function inspectSqlServer(source: string) {
  const components: ConnectionStringComponent[] = [];
  const diagnostics: ConfigDiagnostic[] = [];
  const seen = new Set<string>();
  if (/^jdbc:/iu.test(source)) {
    return {
      style: "ado-net" as const,
      components,
      diagnostics: [
        diagnostic(
          "CONNECTION_UNSUPPORTED_STYLE",
          "error",
          "JDBC connection strings are outside the version 1 contract.",
          "source",
        ),
      ],
    };
  }

  let index = 0;
  while (index < source.length) {
    while (
      index < source.length &&
      (/\s/u.test(source[index]!) || source[index] === ";")
    )
      index += 1;
    if (index >= source.length) break;
    const separator = source.indexOf("=", index);
    const semicolon = source.indexOf(";", index);
    if (separator < 0 || (semicolon >= 0 && semicolon < separator)) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_INVALID_SYNTAX",
          "error",
          "ADO.NET connection parameters require an equals sign.",
          "source",
        ),
      );
      break;
    }
    const key = source.slice(index, separator).trim();
    if (!key) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_INVALID_SYNTAX",
          "error",
          "ADO.NET connection parameter names cannot be empty.",
          "source",
        ),
      );
      break;
    }
    const parsed = readAdoNetValue(source, separator + 1);
    if (!parsed.ok) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_UNCLOSED_QUOTE",
          "error",
          "An ADO.NET quoted or braced value is not closed correctly.",
          `components.${key.toLowerCase()}`,
        ),
      );
      break;
    }
    index = parsed.next;
    const lookupKey = key.toLowerCase().replace(/\s+/gu, " ");
    const normalizedKey = sqlServerAliases.get(lookupKey) ?? lookupKey;
    checkDuplicate(normalizedKey, seen, diagnostics);
    appendComponent(components, "sqlserver", key, normalizedKey, parsed.value);
    if (!sqlServerAliases.has(lookupKey)) {
      diagnostics.push(
        diagnostic(
          "CONNECTION_UNKNOWN_OPTION",
          "info",
          "An option is structurally valid but its SqlClient semantics were not evaluated.",
          `components.${normalizedKey}`,
        ),
      );
    }
  }

  checkEmbeddedPassword(components, diagnostics);
  const values = new Map(
    components.map((component) => [component.normalizedKey, component.value]),
  );
  const encrypted = values.get("encrypt");
  if (
    encrypted !== undefined &&
    (booleanValue(encrypted) === false ||
      encrypted.trim().toLowerCase() === "optional")
  ) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_TLS_DISABLED",
        "warning",
        "Transport encryption is explicitly disabled or optional.",
        "components.encrypt",
      ),
    );
  }
  if (booleanValue(values.get("trustServerCertificate") ?? "") === true) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_TRUST_BYPASS",
        "warning",
        "Server certificate trust validation is explicitly bypassed.",
        "components.trustServerCertificate",
      ),
    );
  }
  if (booleanValue(values.get("persistSecurityInfo") ?? "") === true) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_PERSIST_SECURITY_INFO",
        "warning",
        "Security-sensitive connection information is configured to remain available.",
        "components.persistSecurityInfo",
      ),
    );
  }
  if (values.has("failoverPartner")) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_UNSUPPORTED_MULTI_HOST",
        "error",
        "Multi-host and failover connection strings are outside the version 1 contract.",
        "components.server",
      ),
    );
  }
  const sqlServerEndpoint = values.get("server");
  const sqlServerPort = sqlServerEndpoint?.match(/,([^,]+)$/u)?.[1];
  if (sqlServerPort) {
    checkPort(sqlServerPort.trim(), diagnostics, "components.server");
  }
  if (
    booleanValue(values.get("integratedSecurity") ?? "") === true &&
    (values.has("username") || values.has("password"))
  ) {
    diagnostics.push(
      diagnostic(
        "CONNECTION_IGNORED_CREDENTIALS",
        "info",
        "Integrated security takes precedence over embedded SQL credentials.",
        "components.integratedSecurity",
      ),
    );
  }
  return { style: "ado-net" as const, components, diagnostics };
}

function reportFor(
  dialect: DatabaseDialect,
  style: ConnectionStringStyle,
  components: readonly ConnectionStringComponent[],
  diagnostics: readonly ConfigDiagnostic[],
) {
  const summary = summarizeConfigDiagnostics(diagnostics);
  const report = buildRedactedConfigReport({
    title: "Database Connection Inspection",
    itemLabel: "Components",
    items: components.map((component) => ({
      label: component.key,
      line: 1,
      annotations: [
        dialect,
        style,
        component.category,
        ...(component.sensitive ? ["sensitive"] : []),
      ],
    })),
    diagnostics,
    summary,
  });
  return { summary, report };
}

export function redactConnectionStringInspection(
  inspection: ConnectionStringInspection,
): RedactedConnectionStringInspection {
  return {
    ...inspection,
    components: inspection.components.map(
      ({ value: _value, ...component }) => ({
        ...component,
      }),
    ),
    diagnostics: inspection.diagnostics.map((item) => ({
      ...item,
      ...(item.location ? { location: { ...item.location } } : {}),
    })),
    summary: { ...inspection.summary },
  };
}

export function inspectConnectionString(
  request: ConnectionStringInspectionRequest,
): ToolExecutionResult<ConnectionStringInspection> {
  if (
    !request ||
    typeof request !== "object" ||
    !databaseDialects.has(request.dialect) ||
    typeof request.source !== "string"
  ) {
    return failure(
      "INVALID_INPUT",
      "A supported database dialect and text connection string are required.",
    );
  }
  if (request.source.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a database connection string.");
  }
  if (
    new TextEncoder().encode(request.source).byteLength >
    maximumConnectionStringInputBytes
  ) {
    return failure(
      "LIMIT_EXCEEDED",
      `Connection string input cannot exceed ${maximumConnectionStringInputBytes} bytes.`,
    );
  }
  if (request.source.includes("\0")) {
    return failure(
      "INVALID_INPUT",
      "Connection string input cannot contain NUL bytes.",
    );
  }

  const source =
    request.dialect === "sqlite" ? request.source : request.source.trim();
  const parsed =
    request.dialect === "postgresql"
      ? inspectPostgresql(source)
      : request.dialect === "mysql" || request.dialect === "mariadb"
        ? inspectServerUri(request.dialect, source)
        : request.dialect === "sqlite"
          ? inspectSqlite(source)
          : inspectSqlServer(source);
  const { summary, report } = reportFor(
    request.dialect,
    parsed.style,
    parsed.components,
    parsed.diagnostics,
  );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      dialect: request.dialect,
      style: parsed.style,
      components: parsed.components,
      diagnostics: parsed.diagnostics,
      summary,
      report,
    },
  };
}
