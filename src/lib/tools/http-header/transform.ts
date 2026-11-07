import {
  getHttpFields,
  parseHttpFieldSection,
} from "@/lib/tools/http/transform";
import type { ToolExecutionResult, ToolWarning } from "@/lib/tools/types";

import type {
  CookieAnalysis,
  CookieAttribute,
  HttpHeaderAnalysis,
  HttpHeaderAnalysisRequest,
} from "./types";

const sensitiveFields = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
]);
const knownAttributes = new Set([
  "domain",
  "path",
  "expires",
  "max-age",
  "secure",
  "httponly",
  "samesite",
  "partitioned",
]);

function warning(code: string, message: string, path: string): ToolWarning {
  return { code, message, path };
}

function parseCookiePairs(value: string): CookieAnalysis[] {
  return value
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((pair, index) => {
      const separator = pair.indexOf("=");
      const warnings: ToolWarning[] = [];
      if (separator <= 0) {
        warnings.push(
          warning(
            "INVALID_COOKIE_PAIR",
            "Cookie pairs require a non-empty name and equals sign.",
            `cookie.${index}`,
          ),
        );
      }
      return {
        source: "cookie",
        name: separator > 0 ? pair.slice(0, separator).trim() : pair,
        value: separator > 0 ? pair.slice(separator + 1) : "",
        attributes: [],
        warnings,
      };
    });
}

function parseSetCookie(
  value: string,
  index: number,
  requestUrl: URL | null,
): CookieAnalysis {
  const parts = value.split(";").map((part) => part.trim());
  const pair = parts.shift() ?? "";
  const separator = pair.indexOf("=");
  const name = separator > 0 ? pair.slice(0, separator).trim() : pair;
  const cookieValue = separator > 0 ? pair.slice(separator + 1) : "";
  const attributes: CookieAttribute[] = [];
  const warnings: ToolWarning[] = [];
  const path = `set-cookie.${index}`;
  if (separator <= 0 || name === "") {
    warnings.push(
      warning(
        "INVALID_SET_COOKIE",
        "Set-Cookie requires a non-empty cookie name and equals sign.",
        path,
      ),
    );
  }

  const seen = new Set<string>();
  for (const part of parts) {
    if (!part) continue;
    const attributeSeparator = part.indexOf("=");
    const attributeName = (
      attributeSeparator < 0 ? part : part.slice(0, attributeSeparator)
    )
      .trim()
      .toLowerCase();
    const attributeValue =
      attributeSeparator < 0 ? null : part.slice(attributeSeparator + 1).trim();
    attributes.push({ name: attributeName, value: attributeValue });
    if (seen.has(attributeName)) {
      warnings.push(
        warning(
          "DUPLICATE_COOKIE_ATTRIBUTE",
          `${attributeName} appears more than once; user agents use the last value.`,
          `${path}.${attributeName}`,
        ),
      );
    }
    seen.add(attributeName);
    if (!knownAttributes.has(attributeName)) {
      warnings.push(
        warning(
          "UNKNOWN_COOKIE_ATTRIBUTE",
          `Unknown cookie attribute ${attributeName} was preserved.`,
          `${path}.${attributeName}`,
        ),
      );
    }
  }

  const has = (attribute: string) => seen.has(attribute);
  const get = (attribute: string) =>
    attributes.findLast((item) => item.name === attribute)?.value ?? null;
  const sameSite = get("samesite")?.toLowerCase();
  if (sameSite && !["strict", "lax", "none"].includes(sameSite)) {
    warnings.push(
      warning(
        "INVALID_SAMESITE",
        "SameSite must be Strict, Lax, or None.",
        `${path}.samesite`,
      ),
    );
  }
  if (sameSite === "none" && !has("secure")) {
    warnings.push(
      warning(
        "SAMESITE_NONE_WITHOUT_SECURE",
        "SameSite=None cookies should also use Secure.",
        path,
      ),
    );
  }
  if (has("partitioned") && !has("secure")) {
    warnings.push(
      warning(
        "PARTITIONED_WITHOUT_SECURE",
        "Partitioned cookies require Secure in current browsers.",
        path,
      ),
    );
  }
  if (name.startsWith("__Secure-") && !has("secure")) {
    warnings.push(
      warning(
        "SECURE_PREFIX_REQUIREMENT",
        "__Secure- cookies require Secure.",
        path,
      ),
    );
  }
  if (
    name.startsWith("__Host-") &&
    (!has("secure") || has("domain") || get("path") !== "/")
  ) {
    warnings.push(
      warning(
        "HOST_PREFIX_REQUIREMENT",
        "__Host- cookies require Secure, Path=/, and no Domain.",
        path,
      ),
    );
  }
  const maxAge = get("max-age");
  if (maxAge !== null && !/^-?\d+$/u.test(maxAge)) {
    warnings.push(
      warning(
        "INVALID_MAX_AGE",
        "Max-Age must be an integer number of seconds.",
        `${path}.max-age`,
      ),
    );
  }
  const expires = get("expires");
  if (expires !== null && Number.isNaN(Date.parse(expires))) {
    warnings.push(
      warning(
        "INVALID_EXPIRES",
        "Expires is not a recognized HTTP date.",
        `${path}.expires`,
      ),
    );
  }
  const domain = get("domain");
  if (
    domain &&
    requestUrl &&
    requestUrl.hostname !== domain.replace(/^\./u, "") &&
    !requestUrl.hostname.endsWith(`.${domain.replace(/^\./u, "")}`)
  ) {
    warnings.push(
      warning(
        "DOMAIN_MISMATCH",
        "Domain does not include the supplied request host.",
        `${path}.domain`,
      ),
    );
  }
  if (has("secure") && requestUrl?.protocol === "http:") {
    warnings.push(
      warning(
        "SECURE_OVER_HTTP",
        "Secure cookies are not sent over an HTTP request URL.",
        path,
      ),
    );
  }
  return {
    source: "set-cookie",
    name,
    value: cookieValue,
    attributes,
    warnings,
  };
}

function buildReport(analysis: Omit<HttpHeaderAnalysis, "report">): string {
  const lines = [
    "HTTP Header & Cookie Analysis",
    `Start line: ${analysis.section.startLine ?? "none"}`,
    `Fields: ${analysis.section.fields.length}`,
    `Cookies: ${analysis.cookies.length}`,
    "",
    "Redacted fields:",
    ...analysis.redactedFields.map((field) => `${field.name}: ${field.value}`),
  ];
  if (analysis.warnings.length > 0) {
    lines.push(
      "",
      "Warnings:",
      ...analysis.warnings.map((item) => `- [${item.code}] ${item.message}`),
    );
  }
  return lines.join("\n");
}

export function analyzeHttpHeaders(
  request: HttpHeaderAnalysisRequest,
): ToolExecutionResult<HttpHeaderAnalysis> {
  const parsed = parseHttpFieldSection(request.headers);
  if (!parsed.ok) return parsed;
  let requestUrl: URL | null = null;
  if (request.requestUrl?.trim()) {
    try {
      requestUrl = new URL(request.requestUrl);
      if (!["http:", "https:"].includes(requestUrl.protocol)) throw new Error();
    } catch {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Request URL must be an absolute HTTP or HTTPS URL.",
          path: "requestUrl",
        },
      };
    }
  }

  const cookies = [
    ...getHttpFields(parsed.value, "cookie").flatMap((field) =>
      parseCookiePairs(field.value),
    ),
    ...getHttpFields(parsed.value, "set-cookie").map((field, index) =>
      parseSetCookie(field.value, index, requestUrl),
    ),
  ];
  const warnings = [
    ...parsed.value.warnings,
    ...cookies.flatMap((cookie) => cookie.warnings),
  ];
  const redactedFields = parsed.value.fields.map((field) => ({
    ...field,
    value: sensitiveFields.has(field.lowerName) ? "[REDACTED]" : field.value,
  }));
  const base = {
    section: parsed.value,
    cookies,
    warnings,
    redactedFields,
  };
  return { ok: true, value: { ...base, report: buildReport(base) } };
}
