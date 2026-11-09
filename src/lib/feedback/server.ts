import { createHmac } from "node:crypto";

import {
  resolveClientAddress,
  type ClientIpPolicy,
} from "@/lib/security/client-ip";
import type { FeedbackProviderAdapter, FeedbackProviderId } from "./provider";
import {
  createTurnstileUpstashResendProvider,
  turnstileUpstashResendProviderId,
  type TurnstileUpstashResendConfig,
} from "./providers/turnstile-upstash-resend";

export type FeedbackAvailabilityReason =
  "configuration-unavailable" | "provider-unavailable-in-region";

export type FeedbackPublicConfig =
  | {
      enabled: true;
      provider: FeedbackProviderId;
      siteKey: string;
      reason: null;
    }
  | {
      enabled: false;
      provider: null;
      siteKey: "";
      reason: FeedbackAvailabilityReason;
    };

export interface FeedbackServerConfig {
  region: "global";
  provider: typeof turnstileUpstashResendProviderId;
  providerConfig: TurnstileUpstashResendConfig;
  rateLimitSecret: string;
}

export interface FeedbackServerRuntime {
  provider: FeedbackProviderAdapter;
  rateLimitSecret: string;
}

function value(
  environment: NodeJS.ProcessEnv | Record<string, string | undefined>,
  name: string,
) {
  return environment[name]?.trim() ?? "";
}

export function readFeedbackConfig(
  environment:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): FeedbackServerConfig | null {
  if (value(environment, "IT_TOOLS_DEPLOYMENT_REGION") !== "global") {
    return null;
  }

  const providerConfig = {
    turnstileSecret: value(environment, "TURNSTILE_SECRET_KEY"),
    resendApiKey: value(environment, "RESEND_API_KEY"),
    fromEmail: value(environment, "FEEDBACK_FROM_EMAIL"),
    toEmail: value(environment, "FEEDBACK_TO_EMAIL"),
    upstashUrl: value(environment, "UPSTASH_REDIS_REST_URL"),
    upstashToken: value(environment, "UPSTASH_REDIS_REST_TOKEN"),
  };
  const rateLimitSecret = value(environment, "FEEDBACK_RATE_LIMIT_SECRET");
  const allowed = value(environment, "TURNSTILE_ALLOWED_HOSTNAMES")
    .split(",")
    .map((hostname) => hostname.trim().toLowerCase())
    .filter(Boolean);

  if (
    Object.values(providerConfig).some((entry) => !entry) ||
    !rateLimitSecret ||
    allowed.length === 0
  ) {
    return null;
  }
  return {
    region: "global",
    provider: turnstileUpstashResendProviderId,
    providerConfig: {
      turnstileSecret: providerConfig.turnstileSecret,
      turnstileAllowedHostnames: allowed,
      resendApiKey: providerConfig.resendApiKey,
      fromEmail: providerConfig.fromEmail,
      toEmail: providerConfig.toEmail,
      upstashUrl: providerConfig.upstashUrl,
      upstashToken: providerConfig.upstashToken,
    },
    rateLimitSecret,
  };
}

export function readFeedbackPublicConfig(
  environment:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): FeedbackPublicConfig {
  if (value(environment, "IT_TOOLS_DEPLOYMENT_REGION") === "cn") {
    return {
      enabled: false,
      provider: null,
      siteKey: "",
      reason: "provider-unavailable-in-region",
    };
  }

  const serverConfig = readFeedbackConfig(environment);
  const siteKey = value(environment, "NEXT_PUBLIC_TURNSTILE_SITE_KEY");
  if (!serverConfig || !siteKey) {
    return {
      enabled: false,
      provider: null,
      siteKey: "",
      reason: "configuration-unavailable",
    };
  }
  return {
    enabled: true,
    provider: serverConfig.provider,
    siteKey,
    reason: null,
  };
}

export function createFeedbackRuntime(
  config: FeedbackServerConfig,
  fetcher: typeof fetch = fetch,
): FeedbackServerRuntime {
  switch (config.provider) {
    case turnstileUpstashResendProviderId:
      return {
        provider: createTurnstileUpstashResendProvider(
          config.providerConfig,
          fetcher,
        ),
        rateLimitSecret: config.rateLimitSecret,
      };
  }
}

export function getNetworkAddress(headers: Headers, policy: ClientIpPolicy) {
  return resolveClientAddress(headers, policy);
}

export function hmacNetworkIdentifier(address: string, secret: string) {
  return createHmac("sha256", secret).update(address).digest("hex");
}
