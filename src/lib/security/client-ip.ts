import {
  formatIpAddress,
  parseIpAddress,
} from "@/lib/tools/ip-address/transform";

export const clientIpHeaders = [
  "cf-connecting-ip",
  "x-real-ip",
  "x-forwarded-for",
] as const;

export type ClientIpHeader = (typeof clientIpHeaders)[number] | "none";

export interface ClientIpPolicy {
  header: ClientIpHeader;
  trustedHops: number;
}

const maximumTrustedHops = 8;

function normalizeAddress(value: string) {
  const parsed = parseIpAddress(value);
  return parsed.ok ? formatIpAddress(parsed.value) : null;
}

function readForwardedAddress(value: string, trustedHops: number) {
  const entries = value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length < trustedHops) return null;
  return normalizeAddress(entries[entries.length - trustedHops]!);
}

const clientIpHeaderValues = ["none", ...clientIpHeaders] as const;

export function readClientIpPolicy(
  environment:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): ClientIpPolicy | null {
  const header = environment.IT_TOOLS_CLIENT_IP_HEADER?.trim().toLowerCase();
  if (
    !header ||
    !clientIpHeaderValues.includes(
      header as (typeof clientIpHeaderValues)[number],
    )
  ) {
    return null;
  }
  if (header === "none") {
    return environment.NODE_ENV === "production"
      ? null
      : { header: "none", trustedHops: 0 };
  }

  const rawHops = environment.IT_TOOLS_CLIENT_IP_HOPS?.trim() ?? "1";
  if (!/^(?:[1-9]\d?)$/u.test(rawHops)) return null;
  const trustedHops = Number(rawHops);
  if (trustedHops > maximumTrustedHops) return null;
  if (header !== "x-forwarded-for" && trustedHops !== 1) return null;

  return {
    header: header as (typeof clientIpHeaders)[number],
    trustedHops,
  };
}

export function resolveClientAddress(
  headers: Headers,
  policy: ClientIpPolicy,
): string | null {
  if (policy.header === "none") return "unknown";

  const value = headers.get(policy.header);
  if (!value) return null;

  if (policy.header === "x-forwarded-for") {
    return readForwardedAddress(value, policy.trustedHops);
  }

  return normalizeAddress(value);
}
