import Stripe from "stripe";
import { describe, expect, it } from "vitest";

import type { BillingServerConfig } from "./config";
import { createStripeBillingProvider } from "./provider";

const config: BillingServerConfig = {
  secretKey: "sk_test_123",
  webhookSecret: "whsec_test_secret",
  prices: { month: "price_month", year: "price_year" },
  portalConfigurationId: null,
  checkoutEnabled: true,
};

describe("Stripe billing provider", () => {
  it("verifies the unmodified raw webhook body with Stripe's official signer", async () => {
    const payload = JSON.stringify({
      id: "evt_123",
      object: "event",
      created: 10,
      type: "customer.subscription.updated",
      data: { object: { object: "subscription", id: "sub_123" } },
    });
    const signature = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret: config.webhookSecret,
      timestamp: Math.floor(Date.now() / 1_000),
    });
    const provider = createStripeBillingProvider(config);
    await expect(
      provider.verifyWebhook(payload, signature),
    ).resolves.toMatchObject({
      id: "evt_123",
      subscriptionId: "sub_123",
      createdAt: 10_000,
    });
    await expect(
      provider.verifyWebhook(`${payload} `, signature),
    ).rejects.toThrow();
  });
});
