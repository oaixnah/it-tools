import type { ToolSlug } from "./registry";

export const maximumRecommendedContentBytes = 64 * 1024;

export const contentRecommendationKinds = [
  "json",
  "jwt",
  "database-connection",
  "url",
  "svg",
  "xml",
  "certificate",
  "csr",
  "private-key",
  "dotenv",
  "curl",
  "csv",
  "tsv",
  "ip-cidr",
  "yaml",
] as const;

export type ContentRecommendationKind =
  (typeof contentRecommendationKinds)[number];

export type ContentRecommendationConfidence = "high" | "medium";

export type ContentRecommendationResult =
  | { status: "empty" }
  | { status: "too-large"; maximumBytes: number }
  | { status: "unknown" }
  | {
      status: "matched";
      kind: ContentRecommendationKind;
      confidence: ContentRecommendationConfidence;
      sensitive: boolean;
      format: string;
      tools: readonly ToolSlug[];
    };

function matched(
  kind: ContentRecommendationKind,
  tools: readonly ToolSlug[],
  options: {
    confidence?: ContentRecommendationConfidence;
    sensitive?: boolean;
    format?: string;
  } = {},
): ContentRecommendationResult {
  return {
    status: "matched",
    kind,
    confidence: options.confidence ?? "high",
    sensitive: options.sensitive ?? false,
    format: options.format ?? kind,
    tools,
  };
}

function isJwt(value: string) {
  const parts = value.split(".");
  if (
    parts.length !== 3 ||
    parts.some((part) => !/^[A-Za-z0-9_-]+$/u.test(part))
  ) {
    return false;
  }
  try {
    const normalized = parts[0].replace(/-/gu, "+").replace(/_/gu, "/");
    const header = JSON.parse(
      atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")),
    ) as unknown;
    return Boolean(
      header &&
      typeof header === "object" &&
      typeof (header as Record<string, unknown>).alg === "string",
    );
  } catch {
    return false;
  }
}

function isDatabaseConnection(value: string) {
  if (/^(?:postgres(?:ql)?|mysql|mariadb|sqlserver):\/\//iu.test(value)) {
    return true;
  }
  const adoKeys = value
    .split(";")
    .map((part) => part.split("=", 1)[0].trim().toLowerCase());
  return (
    adoKeys.filter((key) =>
      [
        "server",
        "data source",
        "database",
        "initial catalog",
        "user id",
        "password",
      ].includes(key),
    ).length >= 2
  );
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function delimiterCount(line: string, delimiter: string) {
  return line.split(delimiter).length - 1;
}

function isDelimited(value: string, delimiter: string) {
  const lines = value
    .split(/\r?\n/u)
    .filter((line) => line.length > 0)
    .slice(0, 12);
  if (lines.length < 2) return false;
  const expected = delimiterCount(lines[0], delimiter);
  return (
    expected > 0 &&
    lines.every((line) => delimiterCount(line, delimiter) === expected)
  );
}

function isIpOrCidr(value: string) {
  const ipv4 = value.match(/^(\d{1,3}(?:\.\d{1,3}){3})(?:\/(\d{1,2}))?$/u);
  if (ipv4) {
    return (
      ipv4[1].split(".").every((part) => Number(part) <= 255) &&
      (ipv4[2] === undefined || Number(ipv4[2]) <= 32)
    );
  }
  const ipv6 = value.match(/^([0-9a-f:]+)(?:\/(\d{1,3}))?$/iu);
  return Boolean(
    ipv6 &&
    ipv6[1].includes(":") &&
    ipv6[1].split(":").length >= 3 &&
    (ipv6[2] === undefined || Number(ipv6[2]) <= 128),
  );
}

function isDotenv(value: string) {
  const assignments = value
    .split(/\r?\n/u)
    .filter((line) =>
      /^\s*(?:export\s+)?[A-Za-z_][A-Za-z0-9_]*\s*=/u.test(line),
    );
  return assignments.length >= 2;
}

function isYaml(value: string) {
  const mappings = value
    .split(/\r?\n/u)
    .filter((line) => /^\s*(?:-\s+)?[A-Za-z0-9_.-]+\s*:\s*\S?/u.test(line));
  return mappings.length >= 2;
}

export function recommendToolsForContent(
  input: string,
): ContentRecommendationResult {
  if (!input.trim()) return { status: "empty" };
  if (
    new TextEncoder().encode(input).byteLength > maximumRecommendedContentBytes
  ) {
    return {
      status: "too-large",
      maximumBytes: maximumRecommendedContentBytes,
    };
  }
  const value = input.trim();

  if (/-----BEGIN (?:RSA |EC |ENCRYPTED )?PRIVATE KEY-----/u.test(value)) {
    return matched(
      "private-key",
      ["pem-der-converter", "secret-scanner", "text-redactor"],
      { sensitive: true, format: "pki pem" },
    );
  }
  if (/-----BEGIN CERTIFICATE-----/u.test(value)) {
    return matched(
      "certificate",
      ["certificate-inspector", "pem-der-converter"],
      { sensitive: true, format: "x.509 certificate pem" },
    );
  }
  if (/-----BEGIN (?:NEW )?CERTIFICATE REQUEST-----/u.test(value)) {
    return matched("csr", ["csr-inspector", "pem-der-converter"], {
      sensitive: true,
      format: "pkcs#10 csr pem",
    });
  }
  if (isJwt(value)) {
    return matched(
      "jwt",
      ["jose-inspector", "secret-scanner", "text-redactor"],
      { sensitive: true, format: "jose compact" },
    );
  }
  if (isDatabaseConnection(value)) {
    return matched(
      "database-connection",
      ["database-connection-inspector", "secret-scanner", "text-redactor"],
      { sensitive: true, format: "database connection string" },
    );
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    const sensitive =
      parsed !== null &&
      typeof parsed === "object" &&
      /"(?:password|passwd|secret|token|api[_-]?key|private[_-]?key)"\s*:/iu.test(
        value,
      );
    return matched(
      "json",
      sensitive
        ? ["secret-scanner", "json-formatter", "text-redactor"]
        : ["json-formatter", "query-transform-lab", "data-diff"],
      { sensitive, format: "json" },
    );
  } catch {
    // Continue through format-specific recognizers.
  }
  if (/^<svg(?:\s|>)/iu.test(value)) {
    return matched(
      "svg",
      ["svg-sanitizer", "svg-formatter-minifier", "svg-converter"],
      { format: "svg" },
    );
  }
  if (/^(?:<\?xml[\s\S]*?\?>\s*)?<([A-Za-z_][\w:.-]*)(?:\s|>)/u.test(value)) {
    return matched("xml", ["xml-formatter", "data-diff", "text-escape"], {
      confidence: "medium",
      format: "xml",
    });
  }
  if (/^curl(?:\s|\\\r?\n)/u.test(value)) {
    return matched(
      "curl",
      ["curl-request-converter", "http-request-builder", "secret-scanner"],
      { sensitive: true, format: "curl command" },
    );
  }
  if (isHttpUrl(value)) {
    return matched(
      "url",
      ["url-inspector", "http-request-builder", "qr-code-generator"],
      { format: "url" },
    );
  }
  if (isDotenv(value)) {
    return matched(
      "dotenv",
      ["env-inspector", "secret-scanner", "text-redactor"],
      { sensitive: true, format: "dotenv" },
    );
  }
  if (isDelimited(value, "\t")) {
    return matched("tsv", ["tsv-viewer", "data-to-sql", "data-diff"], {
      format: "tsv",
    });
  }
  if (isDelimited(value, ",")) {
    return matched("csv", ["csv-viewer", "data-to-sql", "data-diff"], {
      format: "csv",
    });
  }
  if (isIpOrCidr(value)) {
    return matched(
      "ip-cidr",
      ["ip-address-inspector", "cidr-matcher", "cidr-subnet-calculator"],
      { format: "ip address or cidr" },
    );
  }
  if (isYaml(value)) {
    return matched(
      "yaml",
      ["yaml-formatter", "query-transform-lab", "data-diff"],
      { confidence: "medium", format: "yaml" },
    );
  }
  return { status: "unknown" };
}
