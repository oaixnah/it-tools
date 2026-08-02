import { createHmac } from "node:crypto";

import type { FeedbackSubmission } from "./types";

const externalTimeoutMs = 10_000;

export interface FeedbackServerConfig {
  turnstileSecret: string;
  turnstileAllowedHostnames: readonly string[];
  resendApiKey: string;
  fromEmail: string;
  toEmail: string;
  upstashUrl: string;
  upstashToken: string;
  rateLimitSecret: string;
}

export type RateLimitResult =
  { allowed: true } | { allowed: false; retryAfter: number };

export interface FeedbackDependencies {
  rateLimit: (networkId: string) => Promise<RateLimitResult>;
  verify: (
    submission: FeedbackSubmission,
    networkAddress: string,
  ) => Promise<"verified" | "failed" | "unavailable">;
  deliver: (submission: FeedbackSubmission) => Promise<boolean>;
}

export function readFeedbackConfig(
  environment: NodeJS.ProcessEnv = process.env,
): FeedbackServerConfig | null {
  const config = {
    turnstileSecret: environment.TURNSTILE_SECRET_KEY,
    resendApiKey: environment.RESEND_API_KEY,
    fromEmail: environment.FEEDBACK_FROM_EMAIL,
    toEmail: environment.FEEDBACK_TO_EMAIL,
    upstashUrl: environment.UPSTASH_REDIS_REST_URL,
    upstashToken: environment.UPSTASH_REDIS_REST_TOKEN,
    rateLimitSecret: environment.FEEDBACK_RATE_LIMIT_SECRET,
  };
  const allowed = (environment.TURNSTILE_ALLOWED_HOSTNAMES ?? "")
    .split(",")
    .map((hostname) => hostname.trim().toLowerCase())
    .filter(Boolean);

  if (Object.values(config).some((value) => !value) || allowed.length === 0) {
    return null;
  }
  return {
    turnstileSecret: config.turnstileSecret!,
    turnstileAllowedHostnames: allowed,
    resendApiKey: config.resendApiKey!,
    fromEmail: config.fromEmail!,
    toEmail: config.toEmail!,
    upstashUrl: config.upstashUrl!,
    upstashToken: config.upstashToken!,
    rateLimitSecret: config.rateLimitSecret!,
  };
}

export function getNetworkAddress(headers: Headers) {
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export function hmacNetworkIdentifier(address: string, secret: string) {
  return createHmac("sha256", secret).update(address).digest("hex");
}

function withTimeout() {
  return AbortSignal.timeout(externalTimeoutMs);
}

export function createFeedbackDependencies(
  config: FeedbackServerConfig,
  fetcher: typeof fetch = fetch,
): FeedbackDependencies {
  return {
    async rateLimit(networkId) {
      const now = Date.now();
      const windows = [
        {
          key: `feedback:network:10m:${networkId}:${Math.floor(now / 600_000)}`,
          limit: 5,
          ttl: 600,
        },
        {
          key: `feedback:network:day:${networkId}:${Math.floor(now / 86_400_000)}`,
          limit: 20,
          ttl: 86_400,
        },
        {
          key: `feedback:global:hour:${Math.floor(now / 3_600_000)}`,
          limit: 500,
          ttl: 3_600,
        },
      ];
      const script = [
        "local allowed = 1",
        "local retry = 0",
        "for i = 1, 3 do",
        "  local count = redis.call('INCR', KEYS[i])",
        "  if count == 1 then redis.call('EXPIRE', KEYS[i], ARGV[i]) end",
        "  if count > tonumber(ARGV[i + 3]) then",
        "    allowed = 0",
        "    local ttl = redis.call('TTL', KEYS[i])",
        "    if ttl > retry then retry = ttl end",
        "  end",
        "end",
        "return {allowed, retry}",
      ].join("\n");
      try {
        const response = await fetcher(config.upstashUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.upstashToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify([
            "EVAL",
            script,
            "3",
            ...windows.map((window) => window.key),
            ...windows.map((window) => String(window.ttl)),
            ...windows.map((window) => String(window.limit)),
          ]),
          signal: withTimeout(),
        });
        if (!response.ok) throw new Error("rate limit unavailable");
        const payload = (await response.json()) as {
          result?: [number, number];
        };
        if (!Array.isArray(payload.result))
          throw new Error("invalid rate limit response");
        return payload.result[0] === 1
          ? { allowed: true }
          : { allowed: false, retryAfter: Math.max(1, payload.result[1]) };
      } catch {
        throw new Error("rate limit unavailable");
      }
    },

    async verify(submission, networkAddress) {
      try {
        const response = await fetcher(
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              secret: config.turnstileSecret,
              response: submission.turnstileToken,
              remoteip: networkAddress,
              idempotency_key: submission.requestId,
            }),
            signal: withTimeout(),
          },
        );
        if (!response.ok) return "unavailable";
        const payload = (await response.json()) as {
          success?: boolean;
          action?: string;
          hostname?: string;
        };
        if (!payload.success) return "failed";
        const hostname = payload.hostname?.toLowerCase();
        if (
          payload.action !== "feedback" ||
          !hostname ||
          !config.turnstileAllowedHostnames.includes(hostname)
        ) {
          return "failed";
        }
        return "verified";
      } catch {
        return "unavailable";
      }
    },

    async deliver(submission) {
      const contact = submission.contactEmail ?? "Not provided";
      const text = [
        `Reference: ${submission.requestId}`,
        `Category: ${submission.category}`,
        `Locale: ${submission.locale}`,
        `Page: ${submission.pagePath}`,
        `Tool: ${submission.toolSlug ?? "Not provided"}`,
        `App revision: ${submission.appRevision}`,
        `Contact authorized: ${submission.contactConsent ? "Yes" : "No"}`,
        `Contact email: ${contact}`,
        "",
        "Feedback:",
        submission.message,
      ].join("\n");
      try {
        const response = await fetcher("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.resendApiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": submission.requestId,
          },
          body: JSON.stringify({
            from: config.fromEmail,
            to: [config.toEmail],
            subject: `[IT Tools feedback] ${submission.category} ${submission.requestId}`,
            text,
          }),
          signal: withTimeout(),
        });
        return response.ok;
      } catch {
        return false;
      }
    },
  };
}
