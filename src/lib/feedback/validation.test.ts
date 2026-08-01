import { describe, expect, it } from "vitest";

import { validateFeedbackSubmission } from "./validation";

const valid = {
  schemaVersion: 1,
  requestId: "018f4a56-0b88-7d32-8f2f-a1b2c3d4e5f6",
  category: "bug",
  message: "The formatter loses the selected output view.",
  contactConsent: false,
  locale: "en",
  pagePath: "/en/help",
  toolSlug: "json-formatter",
  appRevision: "test-revision",
  turnstileToken: "test-token",
};

describe("validateFeedbackSubmission", () => {
  it("accepts the bounded feedback contract", () => {
    expect(validateFeedbackSubmission(valid)).toMatchObject(valid);
  });

  it.each([
    { message: "too short" },
    { category: "sales" },
    { pagePath: "https://example.com/en/help" },
    { pagePath: "/zh/help" },
    { toolSlug: "not-a-tool" },
    { turnstileToken: "x".repeat(2049) },
  ])("rejects invalid fields: %o", (override) => {
    expect(validateFeedbackSubmission({ ...valid, ...override })).toBeNull();
  });

  it("requires explicit contact consent when an email is present", () => {
    expect(
      validateFeedbackSubmission({
        ...valid,
        contactEmail: "person@example.com",
        contactConsent: false,
      }),
    ).toBeNull();
    expect(
      validateFeedbackSubmission({
        ...valid,
        contactEmail: "person@example.com",
        contactConsent: true,
      }),
    ).not.toBeNull();
  });
});
