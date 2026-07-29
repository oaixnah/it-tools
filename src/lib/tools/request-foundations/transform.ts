import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

import type {
  HttpRequestBuildResult,
  HttpRequestModel,
  HttpUrlComparison,
  HttpUrlInspection,
  OrderedRequestValue,
  UrlInspectionResult,
} from "./types";

export const maximumRequestUrlBytes = 16 * 1024;
export const maximumHttpRequestBytes = 256 * 1024;

const httpTokenPattern = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/u;

function containsInvalidFieldValueCharacter(value: string) {
  return [...value].some((character) => {
    const code = character.charCodeAt(0);
    return (code < 32 && code !== 9) || code === 127;
  });
}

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

function requestFailure(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function orderedValues(
  input: unknown,
  path: "query" | "headers",
): ToolExecutionResult<OrderedRequestValue[]> {
  if (!Array.isArray(input)) {
    return requestFailure(
      "INVALID_INPUT",
      `${path === "query" ? "Query parameters" : "Headers"} must be an ordered list.`,
      path,
    );
  }
  const values: OrderedRequestValue[] = [];
  for (const [index, item] of input.entries()) {
    if (!item || typeof item !== "object") {
      return requestFailure(
        "INVALID_INPUT",
        "Each entry requires a string name and value.",
        `${path}.${index}`,
      );
    }
    const value = item as Partial<OrderedRequestValue>;
    if (typeof value.name !== "string" || typeof value.value !== "string") {
      return requestFailure(
        "INVALID_INPUT",
        "Each entry requires a string name and value.",
        `${path}.${index}`,
      );
    }
    values.push({ name: value.name, value: value.value });
  }
  return { ok: true, value: values };
}

function encodeQueryValue(item: OrderedRequestValue) {
  const value = new URLSearchParams();
  value.append(item.name, item.value);
  return value.toString();
}

export function buildHttpRequest(
  input: HttpRequestModel,
): ToolExecutionResult<HttpRequestBuildResult> {
  if (!input || typeof input !== "object" || input.version !== 1) {
    return requestFailure(
      "UNSUPPORTED_VALUE",
      "Request model version 1 is required.",
      "version",
    );
  }
  if (typeof input.method !== "string" || input.method.trim() === "") {
    return requestFailure("EMPTY_INPUT", "Enter an HTTP method.", "method");
  }
  const method = input.method.trim();
  if (!httpTokenPattern.test(method)) {
    return requestFailure(
      "INVALID_INPUT",
      "HTTP method must use token characters only.",
      "method",
    );
  }

  const inspected = inspectHttpUrl(input.url, "primaryUrl");
  if (!inspected.ok) {
    return {
      ok: false,
      error: { ...inspected.error, path: "url" },
    };
  }
  const query = orderedValues(input.query, "query");
  if (!query.ok) return query;
  const headers = orderedValues(input.headers, "headers");
  if (!headers.ok) return headers;
  for (const [index, header] of headers.value.entries()) {
    if (!httpTokenPattern.test(header.name)) {
      return requestFailure(
        header.name === "" ? "EMPTY_INPUT" : "INVALID_INPUT",
        "Header name must be a non-empty HTTP token.",
        `headers.${index}.name`,
      );
    }
    if (containsInvalidFieldValueCharacter(header.value)) {
      return requestFailure(
        "INVALID_INPUT",
        "Header value cannot contain line breaks or control characters other than tab.",
        `headers.${index}.value`,
      );
    }
  }
  if (input.body !== undefined && typeof input.body !== "string") {
    return requestFailure(
      "INVALID_INPUT",
      "Request body must be text.",
      "body",
    );
  }

  const finalUrl = new URL(inspected.value.serialized);
  finalUrl.hash = "";
  const existingQuery = finalUrl.search.startsWith("?")
    ? finalUrl.search.slice(1)
    : finalUrl.search;
  const structuredQuery = query.value.map(encodeQueryValue);
  const combinedQuery = [existingQuery, ...structuredQuery]
    .filter((value) => value !== "")
    .join("&");
  finalUrl.search = combinedQuery ? `?${combinedQuery}` : "";

  const effectiveHeaders = headers.value.some(
    (header) => header.name.toLowerCase() === "host",
  )
    ? headers.value
    : [{ name: "Host", value: finalUrl.host }, ...headers.value];
  const requestTarget = `${finalUrl.pathname}${finalUrl.search}`;
  const requestLine = `${method} ${requestTarget} HTTP/1.1`;
  const headerSection = effectiveHeaders
    .map((header) => `${header.name}: ${header.value}`)
    .join("\r\n");
  const body = input.body || "";
  const requestText = `${requestLine}\r\n${headerSection}\r\n\r\n${body}`;
  if (
    new TextEncoder().encode(requestText).byteLength > maximumHttpRequestBytes
  ) {
    return requestFailure(
      "LIMIT_EXCEEDED",
      `Generated request is limited to ${maximumHttpRequestBytes} bytes.`,
      "body",
    );
  }

  return {
    ok: true,
    value: {
      model: {
        version: 1,
        method,
        url: inspected.value.serialized,
        query: query.value,
        headers: headers.value,
        ...(body ? { body } : {}),
      },
      finalUrl: finalUrl.href,
      requestTarget,
      requestLine,
      effectiveHeaders,
      headerSection,
      requestText,
    },
  };
}
