import { deploymentRuntimeRegions } from "@/lib/deployment/runtime-contract.mjs";

export const authDeploymentRegions = deploymentRuntimeRegions;

export type AuthDeploymentRegion = (typeof authDeploymentRegions)[number];

export interface AuthServerConfig {
  deploymentRegion: AuthDeploymentRegion;
  databaseUrl: string;
  baseUrl: string;
  secret: string;
  trustedOrigins: readonly string[];
  resend: { apiKey: string; fromEmail: string } | null;
  github: { clientId: string; clientSecret: string } | null;
}

export interface AuthPublicAvailability {
  available: boolean;
  deploymentRegion: AuthDeploymentRegion;
  methods: {
    emailMagicLink: boolean;
    github: boolean;
  };
}

function nonEmpty(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function parseUrl(value: string | null, protocols: readonly string[]) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return protocols.includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function parseEmail(value: string | null) {
  if (!value || value.length > 320 || /[\r\n]/.test(value)) return null;
  const address = value.match(/<([^<>]+)>$/)?.[1] ?? value;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ? value : null;
}

function parseOptionalPair(first: string | null, second: string | null) {
  if (!first && !second) return null;
  return first && second ? ([first, second] as const) : null;
}

export function readAuthServerConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AuthServerConfig | null {
  const deploymentRegion = nonEmpty(environment.IT_TOOLS_DEPLOYMENT_REGION);
  if (
    !deploymentRegion ||
    !authDeploymentRegions.includes(deploymentRegion as AuthDeploymentRegion)
  ) {
    return null;
  }

  const databaseUrl = parseUrl(nonEmpty(environment.DATABASE_URL), [
    "postgres:",
    "postgresql:",
  ]);
  const baseUrl = parseUrl(nonEmpty(environment.BETTER_AUTH_URL), [
    "http:",
    "https:",
  ]);
  const secret = nonEmpty(environment.BETTER_AUTH_SECRET);
  if (!databaseUrl || !baseUrl || !secret || secret.length < 32) return null;
  if (environment.NODE_ENV === "production" && baseUrl.protocol !== "https:") {
    return null;
  }

  const resendPair = parseOptionalPair(
    nonEmpty(environment.RESEND_API_KEY),
    parseEmail(nonEmpty(environment.AUTH_FROM_EMAIL)),
  );
  const githubPair = parseOptionalPair(
    nonEmpty(environment.GITHUB_CLIENT_ID),
    nonEmpty(environment.GITHUB_CLIENT_SECRET),
  );
  const trustedOrigins = new Set([baseUrl.origin]);
  for (const candidate of (environment.AUTH_TRUSTED_ORIGINS ?? "").split(",")) {
    const origin = parseUrl(nonEmpty(candidate), ["http:", "https:"]);
    if (origin && origin.origin === origin.href.replace(/\/$/, "")) {
      trustedOrigins.add(origin.origin);
    }
  }

  return {
    deploymentRegion: deploymentRegion as AuthDeploymentRegion,
    databaseUrl: databaseUrl.href,
    baseUrl: baseUrl.origin,
    secret,
    trustedOrigins: [...trustedOrigins],
    resend: resendPair
      ? { apiKey: resendPair[0], fromEmail: resendPair[1] }
      : null,
    github: githubPair
      ? { clientId: githubPair[0], clientSecret: githubPair[1] }
      : null,
  };
}

export function getAuthPublicAvailability(
  environment: NodeJS.ProcessEnv = process.env,
): AuthPublicAvailability {
  const region = nonEmpty(environment.IT_TOOLS_DEPLOYMENT_REGION);
  const deploymentRegion = authDeploymentRegions.includes(
    region as AuthDeploymentRegion,
  )
    ? (region as AuthDeploymentRegion)
    : "global";
  const config = readAuthServerConfig(environment);
  return {
    available: Boolean(config && (config.resend || config.github)),
    deploymentRegion,
    methods: {
      emailMagicLink: Boolean(config?.resend),
      github: Boolean(config?.github),
    },
  };
}
