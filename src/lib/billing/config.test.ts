import { describe, expect, it } from "vitest";

import type { AuthServerConfig } from "@/lib/auth/config";
import {
  getBillingPublicAvailability,
  readBillingServerConfig,
} from "./config";

const authConfig = { deploymentRegion: "global" } as AuthServerConfig;

function environment(
  overrides: Record<string, string | undefined> = {},
): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "test",
    STRIPE_SECRET_KEY: "sk_test_123456",
    STRIPE_WEBHOOK_SECRET: "whsec_123456",
    STRIPE_PRO_MONTHLY_PRICE_ID: "price_month",
    STRIPE_PRO_YEARLY_PRICE_ID: "price_year",
    STRIPE_PORTAL_CONFIGURATION_ID: "bpc_default",
    IT_TOOLS_PRO_SALES_ENABLED: "false",
    IT_TOOLS_WORKFLOW_SYNC_ENABLED: "false",
    ...overrides,
  } as NodeJS.ProcessEnv;
}

describe("billing configuration", () => {
  it("requires a complete provider configuration and distinct prices", () => {
    expect(readBillingServerConfig(environment())).toMatchObject({
      prices: { month: "price_month", year: "price_year" },
      checkoutEnabled: false,
    });
    expect(
      readBillingServerConfig(
        environment({ STRIPE_WEBHOOK_SECRET: undefined }),
      ),
    ).toBeNull();
    expect(
      readBillingServerConfig(
        environment({ STRIPE_PRO_YEARLY_PRICE_ID: "price_month" }),
      ),
    ).toBeNull();
    expect(
      readBillingServerConfig(environment({ STRIPE_SECRET_KEY: "pk_test_x" })),
    ).toBeNull();
  });

  it("keeps checkout behind an explicit launch switch while preserving portal access", () => {
    expect(getBillingPublicAvailability(authConfig, environment())).toEqual({
      checkout: false,
      portal: true,
    });
    expect(
      getBillingPublicAvailability(
        authConfig,
        environment({ IT_TOOLS_PRO_SALES_ENABLED: "true" }),
      ),
    ).toEqual({ checkout: false, portal: true });
    expect(
      getBillingPublicAvailability(
        authConfig,
        environment({
          IT_TOOLS_PRO_SALES_ENABLED: "true",
          IT_TOOLS_WORKFLOW_SYNC_ENABLED: "true",
        }),
      ),
    ).toEqual({ checkout: true, portal: true });
    expect(getBillingPublicAvailability(null, environment())).toEqual({
      checkout: false,
      portal: false,
    });
    expect(
      getBillingPublicAvailability(
        { deploymentRegion: "cn" } as AuthServerConfig,
        environment({
          IT_TOOLS_PRO_SALES_ENABLED: "true",
          IT_TOOLS_WORKFLOW_SYNC_ENABLED: "true",
        }),
      ),
    ).toEqual({ checkout: false, portal: false });
  });
});
