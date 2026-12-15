import {
  getHttpFields,
  parseHttpFieldSection,
} from "@/lib/tools/http/transform";
import type { HttpFieldSection } from "@/lib/tools/http/types";
import type { ToolExecutionResult, ToolWarning } from "@/lib/tools/types";

import type {
  CorsAnalysis,
  CorsAnalysisRequest,
  CorsCredentialsMode,
} from "./types";

const safelistedMethods = new Set(["GET", "HEAD", "POST"]);
const safelistedRequestHeaders = new Set([
  "accept",
  "accept-language",
  "content-language",
]);
const safelistedResponseHeaders = [
  "cache-control",
  "content-language",
  "content-length",
  "content-type",
  "expires",
  "last-modified",
  "pragma",
];
const safelistedContentTypes = new Set([
  "application/x-www-form-urlencoded",
  "multipart/form-data",
  "text/plain",
]);

function invalid(
  message: string,
  path: string,
): ToolExecutionResult<CorsAnalysis> {
  return {
    ok: false,
    error: { code: "INVALID_INPUT", message, path },
  };
}

function parseOrigin(value: string, allowNull: boolean): string | null {
  if (allowNull && value === "null") return "null";
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function parseOptionalFields(
  value: string,
): ToolExecutionResult<HttpFieldSection | null> {
  if (!value.trim()) return { ok: true, value: null };
  return parseHttpFieldSection(value);
}

function commaTokens(section: HttpFieldSection, name: string) {
  return getHttpFields(section, name)
    .flatMap((field) => field.value.split(","))
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

function isSimpleRangeHeader(value: string) {
  return /^bytes=\d*-\d*$/u.test(value.trim());
}

function nonSafelistedHeaders(section: HttpFieldSection | null) {
  if (!section) return [];
  const names = new Set<string>();
  for (const field of section.fields) {
    if (safelistedRequestHeaders.has(field.lowerName)) continue;
    if (field.lowerName === "content-type") {
      const mediaType = field.value.split(";", 1)[0]!.trim().toLowerCase();
      if (safelistedContentTypes.has(mediaType)) continue;
    }
    if (field.lowerName === "range" && isSimpleRangeHeader(field.value)) {
      continue;
    }
    names.add(field.lowerName);
  }
  return [...names].sort();
}

function allowsOrigin(
  section: HttpFieldSection,
  origin: string,
  credentials: CorsCredentialsMode,
  warnings: ToolWarning[],
) {
  const fields = getHttpFields(section, "access-control-allow-origin");
  if (fields.length !== 1) {
    if (fields.length > 1) {
      warnings.push({
        code: "MULTIPLE_ALLOW_ORIGIN",
        message: "Access-Control-Allow-Origin must appear exactly once.",
        path: "access-control-allow-origin",
      });
    }
    return false;
  }
  const value = fields[0]!.value;
  if (value === "*" && credentials === "include") {
    warnings.push({
      code: "WILDCARD_WITH_CREDENTIALS",
      message: "A credentialed response cannot use a wildcard allowed origin.",
      path: "access-control-allow-origin",
    });
    return false;
  }
  return value === "*" || value === origin;
}

function allowsCredentials(
  section: HttpFieldSection,
  credentials: CorsCredentialsMode,
) {
  if (credentials === "omit") return true;
  return (
    getHttpFields(section, "access-control-allow-credentials").at(-1)?.value ===
    "true"
  );
}

function buildReport(analysis: Omit<CorsAnalysis, "report">) {
  return [
    "CORS Analysis",
    `Request origin: ${analysis.requestOrigin}`,
    `Target origin: ${analysis.targetOrigin}`,
    `Same origin: ${analysis.sameOrigin ? "yes" : "no"}`,
    `Preflight required: ${analysis.preflightRequired ? "yes" : "no"}`,
    `Preflight allowed: ${analysis.preflightAllowed ? "yes" : "no"}`,
    `Actual response allowed: ${analysis.actualResponseAllowed ? "yes" : "no"}`,
    `Readable: ${analysis.readable ? "yes" : "no"}`,
    `Non-safelisted request headers: ${analysis.nonSafelistedRequestHeaders.join(", ") || "none"}`,
    `Exposed response headers: ${analysis.exposedResponseHeaders.join(", ")}`,
    "",
    "Reasons:",
    ...analysis.reasons.map((reason) => `- ${reason}`),
    ...(analysis.warnings.length
      ? [
          "",
          "Warnings:",
          ...analysis.warnings.map(
            (item) => `- [${item.code}] ${item.message}`,
          ),
        ]
      : []),
  ].join("\n");
}

export function analyzeCors(
  request: CorsAnalysisRequest,
): ToolExecutionResult<CorsAnalysis> {
  const requestOrigin = parseOrigin(request.requestOrigin.trim(), true);
  if (!requestOrigin) {
    return invalid(
      'Request origin must be "null" or an absolute HTTP(S) origin.',
      "requestOrigin",
    );
  }
  const targetOrigin = parseOrigin(request.targetUrl.trim(), false);
  if (!targetOrigin) {
    return invalid(
      "Target URL must be an absolute HTTP or HTTPS URL.",
      "targetUrl",
    );
  }
  const method = request.method.trim().toUpperCase();
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Z]+$/u.test(method)) {
    return invalid("Method must use HTTP token characters.", "method");
  }
  if (!["omit", "include"].includes(request.credentials)) {
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        message: "Choose omit or include credentials.",
        path: "credentials",
      },
    };
  }
  const requestFields = parseOptionalFields(request.requestHeaders);
  if (!requestFields.ok) return requestFields;
  const responseFields = parseHttpFieldSection(request.responseHeaders);
  if (!responseFields.ok) return responseFields;

  const sameOrigin = requestOrigin === targetOrigin;
  const nonSafe = nonSafelistedHeaders(requestFields.value);
  const preflightRequired =
    !sameOrigin && (!safelistedMethods.has(method) || nonSafe.length > 0);
  const warnings = [
    ...(requestFields.value?.warnings ?? []),
    ...responseFields.value.warnings,
  ];
  const reasons: string[] = [];

  if (sameOrigin) {
    reasons.push("Same-origin responses do not require the CORS protocol.");
    const base = {
      requestOrigin,
      targetOrigin,
      sameOrigin,
      preflightRequired: false,
      preflightAllowed: true,
      actualResponseAllowed: true,
      readable: true,
      nonSafelistedRequestHeaders: nonSafe,
      exposedResponseHeaders: safelistedResponseHeaders,
      reasons,
      warnings,
    };
    return { ok: true, value: { ...base, report: buildReport(base) } };
  }

  const originAllowed = allowsOrigin(
    responseFields.value,
    requestOrigin,
    request.credentials,
    warnings,
  );
  const credentialsAllowed = allowsCredentials(
    responseFields.value,
    request.credentials,
  );
  if (!originAllowed) reasons.push("The allowed origin does not match.");
  if (!credentialsAllowed) {
    reasons.push(
      "Credentialed access requires Access-Control-Allow-Credentials: true.",
    );
  }

  let preflightAllowed = true;
  if (preflightRequired) {
    const methods = commaTokens(
      responseFields.value,
      "access-control-allow-methods",
    ).map((value) => value.toUpperCase());
    const wildcardMethods =
      methods.includes("*") && request.credentials === "omit";
    if (
      !safelistedMethods.has(method) &&
      !methods.includes(method) &&
      !wildcardMethods
    ) {
      preflightAllowed = false;
      reasons.push("The preflight response does not allow the request method.");
    }
    const allowedHeaders = commaTokens(
      responseFields.value,
      "access-control-allow-headers",
    );
    const wildcardHeaders =
      allowedHeaders.includes("*") && request.credentials === "omit";
    const blocked = nonSafe.filter((name) => {
      const wildcardAllows = wildcardHeaders && name !== "authorization";
      return !allowedHeaders.includes(name) && !wildcardAllows;
    });
    if (blocked.length) {
      preflightAllowed = false;
      reasons.push(
        `The preflight response does not allow: ${blocked.join(", ")}.`,
      );
    }
    preflightAllowed = preflightAllowed && originAllowed && credentialsAllowed;
  }

  const actualResponseAllowed = originAllowed && credentialsAllowed;
  const readable =
    actualResponseAllowed && (!preflightRequired || preflightAllowed);
  const exposed = new Set(safelistedResponseHeaders);
  const exposeTokens = commaTokens(
    responseFields.value,
    "access-control-expose-headers",
  );
  if (exposeTokens.includes("*") && request.credentials === "omit") {
    for (const field of responseFields.value.fields) {
      if (!field.lowerName.startsWith("access-control-")) {
        exposed.add(field.lowerName);
      }
    }
  } else {
    for (const token of exposeTokens) exposed.add(token);
  }
  if (readable) reasons.push("The modeled CORS checks allow script access.");

  const base = {
    requestOrigin,
    targetOrigin,
    sameOrigin,
    preflightRequired,
    preflightAllowed,
    actualResponseAllowed,
    readable,
    nonSafelistedRequestHeaders: nonSafe,
    exposedResponseHeaders: [...exposed].sort(),
    reasons,
    warnings,
  };
  return { ok: true, value: { ...base, report: buildReport(base) } };
}
