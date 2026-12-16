import type { Locale } from "@/lib/i18n/config";
import type { ToolSlug } from "@/lib/shared/tool-slugs";

export const feedbackCategories = [
  "bug",
  "idea",
  "content",
  "privacy",
  "other",
] as const;

export type FeedbackCategory = (typeof feedbackCategories)[number];

export interface FeedbackSubmission {
  schemaVersion: 1;
  requestId: string;
  category: FeedbackCategory;
  message: string;
  contactEmail?: string;
  contactConsent: boolean;
  locale: Locale;
  pagePath: string;
  toolSlug?: ToolSlug;
  appRevision: string;
  turnstileToken: string;
}

export type FeedbackErrorCode =
  | "INVALID_REQUEST"
  | "VERIFICATION_FAILED"
  | "RATE_LIMITED"
  | "DELIVERY_FAILED"
  | "UNAVAILABLE";

export type FeedbackApiResponse =
  { ok: true; reference: string } | { ok: false; code: FeedbackErrorCode };
