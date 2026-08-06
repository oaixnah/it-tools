import type { FeedbackSubmission } from "./types";

export type FeedbackProviderId = "turnstile-upstash-resend";

export type FeedbackRateLimitResult =
  { allowed: true } | { allowed: false; retryAfter: number };

export type FeedbackVerificationResult = "verified" | "failed" | "unavailable";

export interface FeedbackProviderAdapter {
  readonly id: FeedbackProviderId;
  rateLimit: (networkId: string) => Promise<FeedbackRateLimitResult>;
  verify: (
    submission: FeedbackSubmission,
    networkAddress: string,
  ) => Promise<FeedbackVerificationResult>;
  deliver: (submission: FeedbackSubmission) => Promise<boolean>;
}
