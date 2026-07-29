import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

import type {
  HttpUrlComparison,
  HttpUrlInspection,
  OrderedRequestValue,
  UrlInspectionResult,
} from "./types";

export const maximumRequestUrlBytes = 16 * 1024;

function failure(
  code: ToolError["code"],
  message: string,
  path: "primaryUrl" | "comparisonUrl",
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function queryValues(url: URL): OrderedRequestValue[] {
  return [...url.searchParams.entries()].map(([name, value]) => ({
    name,
    value,
  }));
}

function inspectParsedUrl(input: string, url: URL): HttpUrlInspection {
  const protocol = url.protocol as "http:" | "https:";
  return {
    input,
    serialized: url.href,
    protocol,
    origin: url.origin,
    hostname: url.hostname,
    host: url.host,
    port: url.port,
    pathname: url.pathname,
    search: url.search,
    query: queryValues(url),
    hash: url.hash,
    fragment: url.hash.startsWith("#") ? url.hash.slice(1) : url.hash,
    requestTarget: `${url.pathname}${url.search}`,
  };
}

export function inspectHttpUrl(
  input: unknown,
  path: "primaryUrl" | "comparisonUrl" = "primaryUrl",
): ToolExecutionResult<HttpUrlInspection> {
  if (typeof input !== "string" || input.trim() === "") {
    return failure("EMPTY_INPUT", "Enter an absolute HTTP or HTTPS URL.", path);
  }
  const source = input.trim();
  if (new TextEncoder().encode(source).byteLength > maximumRequestUrlBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      `URL input is limited to ${maximumRequestUrlBytes} bytes.`,
      path,
    );
  }
  if (source.includes("\0")) {
    return failure("INVALID_INPUT", "URL input cannot contain NUL.", path);
  }

  let parsed: URL;
  try {
    parsed = new URL(source);
  } catch {
    return failure(
      "INVALID_INPUT",
      "Enter a valid absolute HTTP or HTTPS URL.",
      path,
    );
  }
  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    !parsed.hostname
  ) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Only absolute HTTP and HTTPS URLs are supported.",
      path,
    );
  }
  if (parsed.username || parsed.password) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Embedded usernames and passwords are not accepted.",
      path,
    );
  }
  return { ok: true, value: inspectParsedUrl(source, parsed) };
}

export function compareHttpUrls(
  primary: HttpUrlInspection,
  comparison: HttpUrlInspection,
): HttpUrlComparison {
  const primaryResource = new URL(primary.serialized);
  const comparisonResource = new URL(comparison.serialized);
  primaryResource.hash = "";
  comparisonResource.hash = "";
  return {
    sameCanonicalUrl: primary.serialized === comparison.serialized,
    sameResource: primaryResource.href === comparisonResource.href,
    sameOrigin: primary.origin === comparison.origin,
  };
}

function reportInspection(
  label: "Primary URL" | "Comparison URL",
  inspection: HttpUrlInspection,
) {
  const query =
    inspection.query.length === 0
      ? ["Query parameters: (none)"]
      : [
          `Query parameters: ${inspection.query.length}`,
          ...inspection.query.map(
            (item, index) =>
              `  ${index + 1}. ${JSON.stringify(item.name)} = ${JSON.stringify(item.value)}`,
          ),
        ];
  return [
    `[${label}]`,
    `Input: ${inspection.input}`,
    `Serialized: ${inspection.serialized}`,
    `Protocol: ${inspection.protocol}`,
    `Origin: ${inspection.origin}`,
    `Hostname: ${inspection.hostname}`,
    `Host: ${inspection.host}`,
    `Port: ${inspection.port || "(default)"}`,
    `Pathname: ${inspection.pathname}`,
    `Search: ${inspection.search || "(none)"}`,
    ...query,
    `Hash: ${inspection.hash || "(none)"}`,
    `Fragment: ${inspection.fragment || "(none)"}`,
    `Request target: ${inspection.requestTarget}`,
  ];
}

export function createUrlInspectionReport(
  primary: HttpUrlInspection,
  comparison?: HttpUrlInspection,
  matches?: HttpUrlComparison,
) {
  const lines = [
    "URL Inspection Report",
    "",
    ...reportInspection("Primary URL", primary),
  ];
  if (comparison && matches) {
    lines.push(
      "",
      ...reportInspection("Comparison URL", comparison),
      "",
      "[Comparison]",
      `Same canonical URL: ${matches.sameCanonicalUrl ? "yes" : "no"}`,
      `Same resource without fragment: ${matches.sameResource ? "yes" : "no"}`,
      `Same origin: ${matches.sameOrigin ? "yes" : "no"}`,
    );
  }
  return `${lines.join("\n")}\n`;
}

export function inspectAndCompareUrls(input: {
  primaryUrl: unknown;
  comparisonUrl?: unknown;
}): ToolExecutionResult<UrlInspectionResult> {
  const primary = inspectHttpUrl(input.primaryUrl, "primaryUrl");
  if (!primary.ok) return primary;

  const comparisonSource =
    typeof input.comparisonUrl === "string" ? input.comparisonUrl.trim() : "";
  if (!comparisonSource) {
    return {
      ok: true,
      value: {
        primary: primary.value,
        report: createUrlInspectionReport(primary.value),
      },
    };
  }
  const comparison = inspectHttpUrl(comparisonSource, "comparisonUrl");
  if (!comparison.ok) return comparison;
  const matches = compareHttpUrls(primary.value, comparison.value);
  return {
    ok: true,
    value: {
      primary: primary.value,
      comparison: comparison.value,
      matches,
      report: createUrlInspectionReport(
        primary.value,
        comparison.value,
        matches,
      ),
    },
  };
}
