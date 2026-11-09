import {
  calculateIpRange,
  parseIpAddress,
  parseIpCidr,
} from "@/lib/tools/ip-address/transform";

import { readClientIpPolicy, resolveClientAddress } from "./client-ip";
import { createFixedWindowRateLimit } from "./fixed-window-rate-limit";

export interface InternalCidrRange {
  source: string;
  version: 4 | 6;
  first: bigint;
  last: bigint;
}

export interface InternalAccessPolicy {
  allowedCidrs: readonly InternalCidrRange[];
  rateLimitPerMinute: number;
}

export type InternalAccessDecision =
  | { ok: true }
  | {
      ok: false;
      status: 403 | 429 | 503;
      code: "FORBIDDEN" | "RATE_LIMITED" | "UNAVAILABLE";
      retryAfter?: number;
    };

const maximumAllowedCidrs = 32;
const maximumRateLimitPerMinute = 600;

function readAllowedCidrs(value: string | undefined) {
  const entries = (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length > maximumAllowedCidrs) return null;

  const ranges: InternalCidrRange[] = [];
  for (const entry of entries) {
    const cidr = parseIpCidr(entry);
    if (!cidr.ok) return null;
    const range = calculateIpRange(cidr.value.address, cidr.value.prefixLength);
    if (!range.ok) return null;
    ranges.push({
      source: entry,
      version: range.value.version,
      first: range.value.first,
      last: range.value.last,
    });
  }
  return ranges;
}

function readRateLimit(value: string | undefined) {
  const source = value?.trim() ?? "";
  if (!source) return 60;
  if (!/^(?:0|[1-9]\d{0,2})$/u.test(source)) return null;
  const limit = Number(source);
  return limit <= maximumRateLimitPerMinute ? limit : null;
}

export function readInternalAccessPolicy(
  environment:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): InternalAccessPolicy | null {
  const allowedCidrs = readAllowedCidrs(
    environment.IT_TOOLS_INTERNAL_ALLOWED_CIDRS,
  );
  const rateLimitPerMinute = readRateLimit(
    environment.IT_TOOLS_INTERNAL_RATE_LIMIT_PER_MINUTE,
  );
  if (!allowedCidrs || rateLimitPerMinute === null) return null;
  return { allowedCidrs, rateLimitPerMinute };
}

function matchesAllowedCidr(
  address: string,
  ranges: readonly InternalCidrRange[],
) {
  const parsed = parseIpAddress(address);
  if (!parsed.ok) return false;
  return ranges.some(
    (range) =>
      range.version === parsed.value.version &&
      parsed.value.value >= range.first &&
      parsed.value.value <= range.last,
  );
}

export function createInternalAccessGuard(
  route: string,
  {
    environment,
    now,
  }: {
    environment?: () => NodeJS.ProcessEnv | Record<string, string | undefined>;
    now?: () => number;
  } = {},
): (headers: Headers) => InternalAccessDecision {
  const limiter = createFixedWindowRateLimit({
    windowMs: 60_000,
    now,
  });

  return function check(headers) {
    const currentEnvironment = environment?.() ?? process.env;
    const policy = readInternalAccessPolicy(currentEnvironment);
    if (!policy) {
      return { ok: false, status: 503, code: "UNAVAILABLE" };
    }

    const clientIpPolicy = readClientIpPolicy(currentEnvironment);
    if (policy.allowedCidrs.length > 0 && !clientIpPolicy) {
      return { ok: false, status: 503, code: "UNAVAILABLE" };
    }
    const address = clientIpPolicy
      ? resolveClientAddress(headers, clientIpPolicy)
      : null;

    if (
      policy.allowedCidrs.length > 0 &&
      (!address || !matchesAllowedCidr(address, policy.allowedCidrs))
    ) {
      return { ok: false, status: 403, code: "FORBIDDEN" };
    }

    const rateLimit = limiter.check(
      `${route}:${address ?? "unknown"}`,
      policy.rateLimitPerMinute,
    );
    if (!rateLimit.allowed) {
      return {
        ok: false,
        status: 429,
        code: "RATE_LIMITED",
        retryAfter: rateLimit.retryAfter,
      };
    }

    return { ok: true };
  };
}
