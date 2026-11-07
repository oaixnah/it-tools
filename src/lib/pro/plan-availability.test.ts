import { describe, expect, it } from "vitest";

import { getProPlanAvailability } from "./plan-availability";

function globalEnvironment(
  overrides: NodeJS.ProcessEnv = {},
): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "test",
    IT_TOOLS_DEPLOYMENT_REGION: "global",
    DATABASE_URL: "postgresql://example.test/tools",
    BETTER_AUTH_URL: "https://tools.example",
    BETTER_AUTH_SECRET: "a".repeat(32),
    RESEND_API_KEY: "re_test",
    AUTH_FROM_EMAIL: "IT Tools <auth@example.test>",
    STRIPE_SECRET_KEY: "sk_test_example",
    STRIPE_WEBHOOK_SECRET: "whsec_example",
    STRIPE_PRO_MONTHLY_PRICE_ID: "price_month",
    STRIPE_PRO_YEARLY_PRICE_ID: "price_year",
    IT_TOOLS_WORKFLOW_SYNC_ENABLED: "true",
    ...overrides,
  };
}

describe("Pro plan availability", () => {
  it("keeps the offer in preview until sales are explicitly enabled", () => {
    expect(getProPlanAvailability(globalEnvironment())).toEqual({
      status: "preview",
      deploymentRegion: "global",
      accountAvailable: true,
      checkoutAvailable: false,
    });
  });

  it("exposes checkout only when account, billing, sync, and sales agree", () => {
    expect(
      getProPlanAvailability(
        globalEnvironment({ IT_TOOLS_PRO_SALES_ENABLED: "true" }),
      ),
    ).toEqual({
      status: "available",
      deploymentRegion: "global",
      accountAvailable: true,
      checkoutAvailable: true,
    });
  });

  it("never advertises international checkout in mainland China", () => {
    expect(
      getProPlanAvailability(
        globalEnvironment({
          IT_TOOLS_DEPLOYMENT_REGION: "cn",
          IT_TOOLS_PRO_SALES_ENABLED: "true",
        }),
      ),
    ).toEqual({
      status: "region-unavailable",
      deploymentRegion: "cn",
      accountAvailable: true,
      checkoutAvailable: false,
    });
  });

  it("fails closed when account services are incomplete", () => {
    expect(
      getProPlanAvailability({ IT_TOOLS_DEPLOYMENT_REGION: "global" }),
    ).toEqual({
      status: "preview",
      deploymentRegion: "global",
      accountAvailable: false,
      checkoutAvailable: false,
    });
  });
});
