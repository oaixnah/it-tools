import { describe, expect, it } from "vitest";

import { getBillingProviderUrl } from "./client";

describe("billing client redirect", () => {
  it("accepts only Stripe's hosted Checkout and Portal origins", () => {
    expect(
      getBillingProviderUrl("https://checkout.stripe.com/c/pay/test"),
    ).toBe("https://checkout.stripe.com/c/pay/test");
    expect(
      getBillingProviderUrl("https://billing.stripe.com/p/session/test"),
    ).toBe("https://billing.stripe.com/p/session/test");
    expect(
      getBillingProviderUrl("https://checkout.stripe.com.attacker.test/x"),
    ).toBeNull();
    expect(getBillingProviderUrl("javascript:alert(1)")).toBeNull();
  });
});
