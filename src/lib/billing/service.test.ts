import { describe, expect, it, vi } from "vitest";

import type { AuthServerConfig } from "@/lib/auth/config";
import type { BillingServerConfig } from "./config";
import type { BillingProviderAdapter } from "./provider";
import type { BillingRepository } from "./repository";
import {
  createBillingCheckout,
  createBillingPortal,
  parseBillingCheckoutRequest,
  parseBillingPortalRequest,
  processBillingWebhook,
} from "./service";

const accountId = "00000000-0000-4000-8000-000000000001";
const requestId = "00000000-0000-4000-8000-000000000002";

const authConfig = {
  baseUrl: "https://tools.example",
} as AuthServerConfig;

const billingConfig: BillingServerConfig = {
  secretKey: "sk_test_123",
  webhookSecret: "whsec_123",
  prices: { month: "price_month", year: "price_year" },
  portalConfigurationId: null,
  checkoutEnabled: true,
};

function repository(
  overrides: Record<string, unknown> = {},
): BillingRepository {
  return {
    readCustomerId: vi.fn(async () => "cus_123"),
    saveCustomerId: vi.fn(async (_account, customer) => customer),
    reserveOperation: vi.fn(async () => ({ status: "accepted" })),
    reserveCheckoutTrial: vi.fn(async () => ({ eligible: true })),
    claimWebhookEvent: vi.fn(async () => "claimed"),
    failWebhookEvent: vi.fn(async () => undefined),
    applySubscription: vi.fn(async () => "applied"),
    readSubscription: vi.fn(async () => null),
    ...overrides,
  } as BillingRepository;
}

function provider(
  overrides: Record<string, unknown> = {},
): BillingProviderAdapter {
  return {
    verifyWebhook: vi.fn(async () => ({
      id: "evt_123",
      type: "customer.subscription.updated",
      createdAt: 8_000,
      subscriptionId: "sub_123",
    })),
    createCustomer: vi.fn(async () => ({ customerId: "cus_123" })),
    validatePrice: vi.fn(async () => true),
    createCheckout: vi.fn(async () => ({
      url: "https://checkout.stripe.com/c/pay/test",
    })),
    createPortal: vi.fn(async () => ({
      url: "https://billing.stripe.com/p/session/test",
    })),
    retrieveSubscription: vi.fn(async () => ({
      customerId: "cus_123",
      subscriptionId: "sub_123",
      priceIds: ["price_month"],
      status: "active",
      currentPeriodEndsAt: 1_000_000,
      trialEndsAt: null,
      cancelAtPeriodEnd: false,
    })),
    ...overrides,
  } as BillingProviderAdapter;
}

describe("billing service", () => {
  it("accepts only exact versioned checkout and portal requests", () => {
    expect(
      parseBillingCheckoutRequest({
        schemaVersion: 1,
        requestId,
        interval: "month",
        locale: "en",
      }),
    ).not.toBeNull();
    expect(
      parseBillingCheckoutRequest({
        schemaVersion: 1,
        requestId,
        interval: "month",
        locale: "en",
        priceId: "price_attacker",
      }),
    ).toBeNull();
    expect(
      parseBillingPortalRequest({ schemaVersion: 1, requestId, locale: "zh" }),
    ).not.toBeNull();
    expect(
      parseBillingPortalRequest({
        schemaVersion: 1,
        requestId: "not-a-uuid",
        locale: "zh",
      }),
    ).toBeNull();
  });

  it("selects the server price and reserves the one-time no-card trial", async () => {
    const repo = repository({ readCustomerId: vi.fn(async () => null) });
    const stripe = provider();
    const result = await createBillingCheckout({
      accountId,
      request: { schemaVersion: 1, requestId, interval: "year", locale: "zh" },
      authConfig,
      billingConfig,
      repository: repo,
      provider: stripe,
      now: 10_500,
    });
    expect(result).toEqual({
      ok: true,
      url: "https://checkout.stripe.com/c/pay/test",
      trialIncluded: true,
    });
    expect(repo.saveCustomerId).toHaveBeenCalledWith(
      accountId,
      "cus_123",
      10_500,
    );
    expect(stripe.createCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId,
        requestId,
        priceId: "price_year",
        trialEligible: true,
        successUrl: "https://tools.example/zh/account?billing=success",
        cancelUrl: "https://tools.example/zh/account?billing=canceled",
      }),
    );
  });

  it("rate limits distinct operations and refuses portal access without a customer", async () => {
    const limited = repository({
      reserveOperation: vi.fn(async () => ({
        status: "rate_limited",
        retryAfterSeconds: 42,
      })),
    });
    expect(
      await createBillingCheckout({
        accountId,
        request: {
          schemaVersion: 1,
          requestId,
          interval: "month",
          locale: "en",
        },
        authConfig,
        billingConfig,
        repository: limited,
        provider: provider(),
      }),
    ).toEqual({
      ok: false,
      code: "RATE_LIMITED",
      retryAfterSeconds: 42,
    });
    expect(
      await createBillingPortal({
        accountId,
        request: { schemaVersion: 1, requestId, locale: "en" },
        authConfig,
        repository: repository({ readCustomerId: vi.fn(async () => null) }),
        provider: provider(),
      }),
    ).toEqual({ ok: false, code: "NOT_FOUND" });

    expect(
      await createBillingCheckout({
        accountId,
        request: {
          schemaVersion: 1,
          requestId,
          interval: "month",
          locale: "en",
        },
        authConfig,
        billingConfig,
        repository: repository({
          reserveCheckoutTrial: vi.fn(async () => ({
            eligible: false,
            retryAfterSeconds: 90,
          })),
        }),
        provider: provider(),
      }),
    ).toEqual({
      ok: false,
      code: "RATE_LIMITED",
      retryAfterSeconds: 90,
    });

    const wrongPrice = provider({ validatePrice: vi.fn(async () => false) });
    expect(
      await createBillingCheckout({
        accountId,
        request: {
          schemaVersion: 1,
          requestId,
          interval: "month",
          locale: "en",
        },
        authConfig,
        billingConfig,
        repository: repository(),
        provider: wrongPrice,
      }),
    ).toEqual({ ok: false, code: "UNAVAILABLE" });
    expect(wrongPrice.createCustomer).not.toHaveBeenCalled();
  });

  it("verifies, deduplicates, and re-reads the current subscription before projection", async () => {
    const repo = repository();
    const stripe = provider();
    expect(
      await processBillingWebhook({
        rawBody: "raw-event",
        signature: "signed",
        billingConfig,
        repository: repo,
        provider: stripe,
        now: 10_000,
      }),
    ).toEqual({ ok: true, result: "applied" });
    expect(stripe.verifyWebhook).toHaveBeenCalledWith("raw-event", "signed");
    expect(stripe.retrieveSubscription).toHaveBeenCalledWith("sub_123");
    expect(repo.applySubscription).toHaveBeenCalledWith({
      sourceCustomerId: "cus_123",
      sourceSubscriptionId: "sub_123",
      sourceEventId: "evt_123",
      sourceEventCreatedAt: 8_000,
      plan: "pro",
      status: "active",
      currentPeriodEndsAt: 1_000_000,
      trialEndsAt: null,
      cancelAtPeriodEnd: false,
      updatedAt: 10_000,
    });

    const duplicateProvider = provider();
    expect(
      await processBillingWebhook({
        rawBody: "raw-event",
        signature: "signed",
        billingConfig,
        repository: repository({
          claimWebhookEvent: vi.fn(async () => "processed"),
        }),
        provider: duplicateProvider,
        now: 10_000,
      }),
    ).toEqual({ ok: true, result: "duplicate" });
    expect(duplicateProvider.retrieveSubscription).not.toHaveBeenCalled();
  });

  it("fails closed for invalid signatures, unknown prices, and provider failures", async () => {
    expect(
      await processBillingWebhook({
        rawBody: "mutated",
        signature: "bad",
        billingConfig,
        repository: repository(),
        provider: provider({
          verifyWebhook: vi.fn(async () => {
            throw new Error("signature");
          }),
        }),
        now: 10_000,
      }),
    ).toEqual({ ok: false, code: "VERIFICATION_FAILED" });

    const unknownPriceRepo = repository();
    await processBillingWebhook({
      rawBody: "raw",
      signature: "signed",
      billingConfig,
      repository: unknownPriceRepo,
      provider: provider({
        retrieveSubscription: vi.fn(async () => ({
          customerId: "cus_123",
          subscriptionId: "sub_123",
          priceIds: ["price_unknown"],
          status: "active",
          currentPeriodEndsAt: null,
          trialEndsAt: null,
          cancelAtPeriodEnd: false,
        })),
      }),
      now: 10_000,
    });
    expect(unknownPriceRepo.applySubscription).toHaveBeenCalledWith(
      expect.objectContaining({ status: "incomplete" }),
    );

    const failedRepo = repository();
    expect(
      await processBillingWebhook({
        rawBody: "raw",
        signature: "signed",
        billingConfig,
        repository: failedRepo,
        provider: provider({
          retrieveSubscription: vi.fn(async () => {
            throw new Error("timeout");
          }),
        }),
        now: 10_000,
      }),
    ).toEqual({ ok: false, code: "UNAVAILABLE" });
    expect(failedRepo.failWebhookEvent).toHaveBeenCalledWith("evt_123", 10_000);
  });
});
