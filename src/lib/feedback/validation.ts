import { feedbackCategories, type FeedbackSubmission } from "./types";
import { isLocale } from "@/lib/i18n/config";
import { isToolSlug } from "@/lib/tools/registry";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFeedbackCategory(
  value: unknown,
): value is (typeof feedbackCategories)[number] {
  return (
    typeof value === "string" &&
    feedbackCategories.includes(value as (typeof feedbackCategories)[number])
  );
}

export function validateFeedbackSubmission(
  value: unknown,
): FeedbackSubmission | null {
  if (!isRecord(value)) return null;

  const {
    schemaVersion,
    requestId,
    category,
    message,
    contactEmail,
    contactConsent,
    locale,
    pagePath,
    toolSlug,
    appRevision,
    turnstileToken,
  } = value;

  if (schemaVersion !== 1) return null;
  if (typeof requestId !== "string" || !uuidPattern.test(requestId))
    return null;
  if (!isFeedbackCategory(category)) return null;
  if (
    typeof message !== "string" ||
    message.trim().length < 20 ||
    message.length > 4000
  ) {
    return null;
  }
  if (typeof contactConsent !== "boolean") return null;
  if (typeof locale !== "string" || !isLocale(locale)) return null;
  if (
    typeof pagePath !== "string" ||
    pagePath.length > 512 ||
    pagePath.includes("?") ||
    pagePath.includes("#") ||
    !pagePath.startsWith(`/${locale}`) ||
    !/^\/(zh|en)(?:\/|$)/.test(pagePath)
  ) {
    return null;
  }
  if (
    toolSlug !== undefined &&
    (typeof toolSlug !== "string" || !isToolSlug(toolSlug))
  ) {
    return null;
  }
  if (
    typeof appRevision !== "string" ||
    appRevision.length < 1 ||
    appRevision.length > 128 ||
    /[\r\n]/.test(appRevision)
  ) {
    return null;
  }
  if (
    typeof turnstileToken !== "string" ||
    turnstileToken.length < 1 ||
    turnstileToken.length > 2048
  ) {
    return null;
  }
  if (contactEmail !== undefined) {
    if (
      typeof contactEmail !== "string" ||
      contactEmail.length > 254 ||
      !emailPattern.test(contactEmail) ||
      !contactConsent
    ) {
      return null;
    }
  }

  return {
    schemaVersion: 1,
    requestId,
    category,
    message: message.trim(),
    ...(contactEmail ? { contactEmail } : {}),
    contactConsent,
    locale,
    pagePath,
    ...(toolSlug ? { toolSlug } : {}),
    appRevision,
    turnstileToken,
  };
}
