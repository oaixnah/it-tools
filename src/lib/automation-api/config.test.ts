import { describe, expect, it } from "vitest";

import { readAutomationApiServerConfig } from "./config";

function environment(overrides: Record<string, string> = {}) {
  return {
    NODE_ENV: "test",
    IT_TOOLS_DEPLOYMENT_REGION: "global",
    DATABASE_URL: "postgres://user:pass@db.example/tools",
    BETTER_AUTH_URL: "https://tools.example",
    BETTER_AUTH_SECRET: "a".repeat(32),
    RESEND_API_KEY: "re_test",
    AUTH_FROM_EMAIL: "IT Tools <auth@example.com>",
    STRIPE_SECRET_KEY: `sk_test_${"s".repeat(24)}`,
    STRIPE_WEBHOOK_SECRET: `whsec_${"w".repeat(24)}`,
    STRIPE_PRO_MONTHLY_PRICE_ID: "price_monthly",
    STRIPE_PRO_YEARLY_PRICE_ID: "price_yearly",
    IT_TOOLS_AUTOMATION_API_ENABLED: "true",
    AUTOMATION_API_KEY_SECRET: "k".repeat(32),
    ...overrides,
  } as NodeJS.ProcessEnv;
}

describe("automation API config", () => {
  it("requires a global regional billing plane, explicit flag, and HMAC secret", () => {
    expect(readAutomationApiServerConfig(environment())).toEqual({
      deploymentRegion: "global",
      hmacKeyring: { current: "k".repeat(32), previous: null },
    });
    expect(
      readAutomationApiServerConfig(
        environment({ IT_TOOLS_AUTOMATION_API_ENABLED: "false" }),
      ),
    ).toBeNull();
    expect(
      readAutomationApiServerConfig(
        environment({ IT_TOOLS_DEPLOYMENT_REGION: "cn" }),
      ),
    ).toBeNull();
    expect(
      readAutomationApiServerConfig(
        environment({ AUTOMATION_API_KEY_SECRET: "short" }),
      ),
    ).toBeNull();
    expect(
      readAutomationApiServerConfig(
        environment({
          AUTOMATION_API_KEY_SECRET_PREVIOUS: "p".repeat(32),
        }),
      )?.hmacKeyring,
    ).toEqual({ current: "k".repeat(32), previous: "p".repeat(32) });
    expect(
      readAutomationApiServerConfig(
        environment({
          AUTOMATION_API_KEY_SECRET_PREVIOUS: "k".repeat(32),
        }),
      ),
    ).toBeNull();
  });
});
