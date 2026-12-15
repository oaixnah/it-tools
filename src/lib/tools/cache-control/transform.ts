import {
  getHttpFields,
  parseHttpFieldSection,
} from "@/lib/tools/http/transform";
import type { ToolExecutionResult, ToolWarning } from "@/lib/tools/types";

import type {
  CacheControlAnalysis,
  CacheControlContext,
  CacheControlRequest,
  CacheDecision,
  CacheDirective,
} from "./types";

const knownRequest = new Set([
  "max-age",
  "max-stale",
  "min-fresh",
  "no-cache",
  "no-store",
  "no-transform",
  "only-if-cached",
]);
const knownResponse = new Set([
  "max-age",
  "must-revalidate",
  "must-understand",
  "no-cache",
  "no-store",
  "no-transform",
  "private",
  "proxy-revalidate",
  "public",
  "s-maxage",
  "immutable",
  "stale-while-revalidate",
  "stale-if-error",
]);
const deltaDirectives = new Set([
  "max-age",
  "s-maxage",
  "min-fresh",
  "max-stale",
  "stale-while-revalidate",
  "stale-if-error",
]);
const maximumDeltaSeconds = 2_147_483_648n;

function splitDirectives(value: string): string[] | null {
  const parts: string[] = [];
  let current = "";
  let quoted = false;
  let escaped = false;
  for (const character of value) {
    if (escaped) {
      current += character;
      escaped = false;
      continue;
    }
    if (character === "\\" && quoted) {
      current += character;
      escaped = true;
      continue;
    }
    if (character === '"') quoted = !quoted;
    if (character === "," && !quoted) {
      parts.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }
  if (quoted) return null;
  parts.push(current.trim());
  return parts.filter(Boolean);
}

function unquote(value: string) {
  if (!(value.startsWith('"') && value.endsWith('"'))) return value;
  return value.slice(1, -1).replace(/\\(["\\])/gu, "$1");
}

function parseDirectives(
  values: string[],
  context: CacheControlContext,
): ToolExecutionResult<{
  directives: CacheDirective[];
  warnings: ToolWarning[];
}> {
  const known = context === "request" ? knownRequest : knownResponse;
  const directives: CacheDirective[] = [];
  const warnings: ToolWarning[] = [];
  for (const value of values) {
    const parts = splitDirectives(value);
    if (!parts) {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Cache-Control contains an unterminated quoted string.",
          path: "cache-control",
        },
      };
    }
    for (const part of parts) {
      const separator = part.indexOf("=");
      const name = (separator < 0 ? part : part.slice(0, separator))
        .trim()
        .toLowerCase();
      const rawValue = separator < 0 ? null : part.slice(separator + 1).trim();
      if (!/^[!#$%&'*+\-.^_`|~0-9a-z]+$/u.test(name) || rawValue === "") {
        return {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message: "Cache-Control contains an invalid directive.",
            path: "cache-control",
          },
        };
      }
      directives.push({
        name,
        value: rawValue === null ? null : unquote(rawValue),
        known: known.has(name),
      });
      if (!known.has(name)) {
        warnings.push({
          code: "UNKNOWN_DIRECTIVE",
          message: `Unknown ${context} directive ${name} was preserved.`,
          path: name,
        });
      }
    }
  }

  const counts = new Map<string, number>();
  for (const directive of directives) {
    counts.set(directive.name, (counts.get(directive.name) ?? 0) + 1);
    if (
      deltaDirectives.has(directive.name) &&
      directive.value !== null &&
      !/^\d+$/u.test(directive.value)
    ) {
      warnings.push({
        code: "INVALID_DELTA_SECONDS",
        message: `${directive.name} requires non-negative integer seconds.`,
        path: directive.name,
      });
    }
  }
  for (const [name, count] of counts) {
    if (count > 1) {
      warnings.push({
        code: "DUPLICATE_DIRECTIVE",
        message: `${name} appears ${count} times; the policy is ambiguous.`,
        path: name,
      });
    }
  }
  const has = (name: string) => counts.has(name);
  if (has("public") && has("private")) {
    warnings.push({
      code: "CONFLICTING_VISIBILITY",
      message: "public and private conflict for shared caches.",
      path: "cache-control",
    });
  }
  if (has("no-store") && (has("max-age") || has("s-maxage"))) {
    warnings.push({
      code: "NO_STORE_WITH_FRESHNESS",
      message: "Freshness directives do not make a no-store response storable.",
      path: "cache-control",
    });
  }
  return { ok: true, value: { directives, warnings } };
}

function deltaValue(directives: CacheDirective[], name: string): string | null {
  const directive = directives.find((item) => item.name === name);
  if (!directive?.value || !/^\d+$/u.test(directive.value)) return null;
  const value = BigInt(directive.value);
  return String(value > maximumDeltaSeconds ? maximumDeltaSeconds : value);
}

function expiresFreshness(
  dateValue: string | undefined,
  expiresValue: string | undefined,
): string | null {
  if (!dateValue || !expiresValue) return null;
  const date = Date.parse(dateValue);
  const expires = Date.parse(expiresValue);
  if (Number.isNaN(date) || Number.isNaN(expires)) return null;
  return String(Math.max(0, Math.floor((expires - date) / 1000)));
}

function responseDecision(
  directives: CacheDirective[],
  shared: boolean,
  explicitExpires: string | null,
): CacheDecision {
  const has = (name: string) =>
    directives.some((directive) => directive.name === name);
  const find = (name: string) =>
    directives.find((directive) => directive.name === name);
  const noCache = find("no-cache");
  const privateDirective = find("private");
  const reasons: string[] = [];
  const privateBlocksSharedStorage =
    shared && Boolean(privateDirective) && privateDirective?.value === null;
  const noCacheBlocksReuse = Boolean(noCache) && noCache?.value === null;
  const store = !has("no-store") && !privateBlocksSharedStorage;
  if (!store) {
    reasons.push(
      has("no-store")
        ? "no-store prevents storage"
        : "private prevents shared-cache storage",
    );
  } else if (privateDirective?.value) {
    reasons.push(
      `private only excludes the listed fields (${privateDirective.value}) from shared storage`,
    );
  }
  const sharedAge = shared ? deltaValue(directives, "s-maxage") : null;
  const maxAge = deltaValue(directives, "max-age");
  const freshnessSeconds = sharedAge ?? maxAge ?? explicitExpires;
  const freshnessSource = sharedAge
    ? "s-maxage"
    : maxAge
      ? "max-age"
      : explicitExpires
        ? "expires"
        : null;
  if (freshnessSource)
    reasons.push(`explicit freshness uses ${freshnessSource}`);
  else reasons.push("no explicit freshness lifetime");
  const reuseWithoutValidation =
    store &&
    !noCacheBlocksReuse &&
    freshnessSeconds !== null &&
    BigInt(freshnessSeconds) > 0n;
  if (noCacheBlocksReuse) {
    reasons.push("no-cache requires validation before reuse");
  } else if (noCache?.value) {
    reasons.push(
      `no-cache only requires validation for the listed fields (${noCache.value})`,
    );
  }
  return {
    store,
    reuseWithoutValidation,
    freshnessSeconds,
    freshnessSource,
    reasons,
  };
}

function requestDecision(directives: CacheDirective[]): CacheDecision {
  const has = (name: string) =>
    directives.some((directive) => directive.name === name);
  const maxAge = deltaValue(directives, "max-age");
  const store = !has("no-store");
  const reuseWithoutValidation =
    !has("no-cache") && maxAge !== "0" && !has("min-fresh");
  const reasons = [
    ...(has("no-store")
      ? ["no-store asks caches not to store the exchange"]
      : []),
    ...(has("no-cache") ? ["no-cache requires validation"] : []),
    ...(maxAge === "0"
      ? ["max-age=0 requires an immediately fresh response"]
      : []),
    ...(has("only-if-cached")
      ? ["only-if-cached forbids network forwarding"]
      : []),
  ];
  return {
    store,
    reuseWithoutValidation,
    freshnessSeconds: maxAge,
    freshnessSource: maxAge ? "max-age" : null,
    reasons: reasons.length ? reasons : ["no restrictive standard directive"],
  };
}

function buildReport(analysis: Omit<CacheControlAnalysis, "report">) {
  const decision = (label: string, value: CacheDecision) => [
    `${label}:`,
    `  Store: ${value.store ? "yes" : "no"}`,
    `  Reuse without validation: ${value.reuseWithoutValidation ? "yes" : "no"}`,
    `  Explicit freshness: ${value.freshnessSeconds ?? "none"}${value.freshnessSeconds ? " seconds" : ""}`,
    ...value.reasons.map((reason) => `  - ${reason}`),
  ];
  return [
    "Cache-Control Analysis",
    `Context: ${analysis.context}`,
    `Directives: ${analysis.directives.map((item) => `${item.name}${item.value === null ? "" : `=${item.value}`}`).join(", ")}`,
    "",
    ...decision("Private cache", analysis.privateCache),
    "",
    ...decision("Shared cache", analysis.sharedCache),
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

export function analyzeCacheControl(
  request: CacheControlRequest,
): ToolExecutionResult<CacheControlAnalysis> {
  if (!["request", "response"].includes(request.context)) {
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        message: "Choose request or response context.",
        path: "context",
      },
    };
  }
  const section = parseHttpFieldSection(request.headers);
  if (!section.ok) return section;
  const cacheControlValues = getHttpFields(section.value, "cache-control").map(
    (field) => field.value,
  );
  if (cacheControlValues.length === 0) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter at least one Cache-Control field.",
        path: "cache-control",
      },
    };
  }
  const parsed = parseDirectives(cacheControlValues, request.context);
  if (!parsed.ok) return parsed;
  const warnings = [...section.value.warnings, ...parsed.value.warnings];

  let privateCache: CacheDecision;
  let sharedCache: CacheDecision;
  if (request.context === "request") {
    privateCache = requestDecision(parsed.value.directives);
    sharedCache = requestDecision(parsed.value.directives);
  } else {
    const explicitExpires = expiresFreshness(
      getHttpFields(section.value, "date").at(-1)?.value,
      getHttpFields(section.value, "expires").at(-1)?.value,
    );
    privateCache = responseDecision(
      parsed.value.directives,
      false,
      explicitExpires,
    );
    sharedCache = responseDecision(
      parsed.value.directives,
      true,
      explicitExpires,
    );
  }

  const base = {
    context: request.context,
    directives: parsed.value.directives,
    privateCache,
    sharedCache,
    warnings,
  };
  return { ok: true, value: { ...base, report: buildReport(base) } };
}
