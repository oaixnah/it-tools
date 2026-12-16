import type { ToolSlug } from "./catalog";
import {
  contentRecommendationTools,
  sensitiveJsonRecommendationTools,
} from "./catalog/recommendation-tools";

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
    return matched("private-key", contentRecommendationTools["private-key"], {
      sensitive: true,
      format: "pki pem",
    });
  }
  if (/-----BEGIN CERTIFICATE-----/u.test(value)) {
    return matched("certificate", contentRecommendationTools.certificate, {
      sensitive: true,
      format: "x.509 certificate pem",
    });
  }
  if (/-----BEGIN (?:NEW )?CERTIFICATE REQUEST-----/u.test(value)) {
    return matched("csr", contentRecommendationTools.csr, {
      sensitive: true,
      format: "pkcs#10 csr pem",
    });
  }
  if (isJwt(value)) {
    return matched("jwt", contentRecommendationTools.jwt, {
      sensitive: true,
      format: "jose compact",
    });
  }
  if (isDatabaseConnection(value)) {
    return matched(
      "database-connection",
      contentRecommendationTools["database-connection"],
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
        ? sensitiveJsonRecommendationTools
        : contentRecommendationTools.json,
      { sensitive, format: "json" },
    );
  } catch {
    // Continue through format-specific recognizers.
  }
  if (/^<svg(?:\s|>)/iu.test(value)) {
    return matched("svg", contentRecommendationTools.svg, { format: "svg" });
  }
  if (/^(?:<\?xml[\s\S]*?\?>\s*)?<([A-Za-z_][\w:.-]*)(?:\s|>)/u.test(value)) {
    return matched("xml", contentRecommendationTools.xml, {
      confidence: "medium",
      format: "xml",
    });
  }
  if (/^curl(?:\s|\\\r?\n)/u.test(value)) {
    return matched("curl", contentRecommendationTools.curl, {
      sensitive: true,
      format: "curl command",
    });
  }
  if (isHttpUrl(value)) {
    return matched("url", contentRecommendationTools.url, { format: "url" });
  }
  if (isDotenv(value)) {
    return matched("dotenv", contentRecommendationTools.dotenv, {
      sensitive: true,
      format: "dotenv",
    });
  }
  if (isDelimited(value, "\t")) {
    return matched("tsv", contentRecommendationTools.tsv, {
      format: "tsv",
    });
  }
  if (isDelimited(value, ",")) {
    return matched("csv", contentRecommendationTools.csv, {
      format: "csv",
    });
  }
  if (isIpOrCidr(value)) {
    return matched("ip-cidr", contentRecommendationTools["ip-cidr"], {
      format: "ip address or cidr",
    });
  }
  if (isYaml(value)) {
    return matched("yaml", contentRecommendationTools.yaml, {
      confidence: "medium",
      format: "yaml",
    });
  }
  return { status: "unknown" };
}
