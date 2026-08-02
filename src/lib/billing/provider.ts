import Stripe from "stripe";

import type { BillingProviderStatus } from "@/lib/pro/billing-projection";
import type { BillingCheckoutInterval, BillingServerConfig } from "./config";

export const billingWebhookEventTypes = [
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.pending_update_applied",
  "customer.subscription.pending_update_expired",
  "customer.subscription.resumed",
  "customer.subscription.trial_will_end",
] as const;

export interface VerifiedBillingWebhookEvent {
  id: string;
  type: string;
  createdAt: number;
  subscriptionId: string | null;
}

export interface BillingProviderSubscription {
  customerId: string;
  subscriptionId: string;
  priceIds: string[];
  status: BillingProviderStatus;
  currentPeriodEndsAt: number | null;
  trialEndsAt: number | null;
  cancelAtPeriodEnd: boolean;
}

export interface BillingProviderAdapter {
  verifyWebhook(
    rawBody: string,
    signature: string,
  ): Promise<VerifiedBillingWebhookEvent>;
  createCustomer(accountId: string): Promise<{ customerId: string }>;
  validatePrice(
    priceId: string,
    interval: BillingCheckoutInterval,
  ): Promise<boolean>;
  createCheckout(input: {
    accountId: string;
    customerId: string;
    requestId: string;
    locale: "en" | "zh";
    interval: BillingCheckoutInterval;
    priceId: string;
    trialEligible: boolean;
    expiresAt: number;
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ url: string }>;
  createPortal(input: {
    customerId: string;
    requestId: string;
    locale: "en" | "zh";
    returnUrl: string;
  }): Promise<{ url: string }>;
  retrieveSubscription(
    subscriptionId: string,
  ): Promise<BillingProviderSubscription>;
  deleteCustomer?(customerId: string, requestId: string): Promise<void>;
}

function providerId(value: unknown, prefix: string) {
  return typeof value === "string" && value.startsWith(prefix) ? value : null;
}

function objectId(value: unknown, prefix: string) {
  if (typeof value === "string") return providerId(value, prefix);
  if (value && typeof value === "object" && "id" in value) {
    return providerId((value as { id?: unknown }).id, prefix);
  }
  return null;
}

function secondsToMilliseconds(value: number | null | undefined) {
  return Number.isSafeInteger(value) && Number(value) >= 0
    ? Number(value) * 1_000
    : null;
}

function isSupportedSubscriptionStatus(
  value: string,
): value is BillingProviderStatus {
  return [
    "trialing",
    "active",
    "past_due",
    "canceled",
    "incomplete",
    "incomplete_expired",
    "unpaid",
    "paused",
  ].includes(value);
}

function subscriptionIdFromEvent(event: Stripe.Event) {
  const object = event.data.object as { object?: unknown; id?: unknown };
  return object.object === "subscription"
    ? providerId(object.id, "sub_")
    : null;
}

function assertBillingUrl(value: string | null, host: string) {
  if (!value) throw new Error("BILLING_PROVIDER_INVALID_RESPONSE");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.hostname !== host) {
    throw new Error("BILLING_PROVIDER_INVALID_RESPONSE");
  }
  return url.href;
}

export function createStripeBillingProvider(
  config: BillingServerConfig,
): BillingProviderAdapter {
  const stripe = new Stripe(config.secretKey, {
    maxNetworkRetries: 0,
    timeout: 10_000,
    telemetry: false,
  });
  const priceValidation = new Map<string, Promise<boolean>>();

  return {
    async verifyWebhook(rawBody, signature) {
      const event = await stripe.webhooks.constructEventAsync(
        rawBody,
        signature,
        config.webhookSecret,
      );
      return {
        id: event.id,
        type: event.type,
        createdAt: event.created * 1_000,
        subscriptionId: subscriptionIdFromEvent(event),
      };
    },
    async createCustomer(accountId) {
      const customer = await stripe.customers.create(
        { metadata: { accountId } },
        { idempotencyKey: `customer:${accountId}` },
      );
      return { customerId: customer.id };
    },
    async validatePrice(priceId, interval) {
      const cacheKey = `${priceId}:${interval}`;
      let validation = priceValidation.get(cacheKey);
      if (!validation) {
        validation = stripe.prices
          .retrieve(priceId)
          .then((price) => {
            const valid =
              price.active &&
              price.type === "recurring" &&
              price.currency === "usd" &&
              price.unit_amount === (interval === "month" ? 500 : 4_800) &&
              price.recurring?.interval === interval &&
              price.recurring.interval_count === 1 &&
              price.recurring.usage_type === "licensed";
            if (!valid) priceValidation.delete(cacheKey);
            return valid;
          })
          .catch((error: unknown) => {
            priceValidation.delete(cacheKey);
            throw error;
          });
        priceValidation.set(cacheKey, validation);
      }
      return validation;
    },
    async createCheckout(input) {
      const session = await stripe.checkout.sessions.create(
        {
          mode: "subscription",
          customer: input.customerId,
          client_reference_id: input.accountId,
          line_items: [{ price: input.priceId, quantity: 1 }],
          locale: input.locale,
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
          expires_at: Math.floor(input.expiresAt / 1_000),
          payment_method_collection: input.trialEligible
            ? "if_required"
            : "always",
          metadata: {
            accountId: input.accountId,
            operationId: input.requestId,
          },
          subscription_data: {
            metadata: { accountId: input.accountId, plan: "pro" },
            ...(input.trialEligible
              ? {
                  trial_period_days: 14,
                  trial_settings: {
                    end_behavior: { missing_payment_method: "cancel" },
                  },
                }
              : {}),
          },
        },
        { idempotencyKey: input.requestId },
      );
      return { url: assertBillingUrl(session.url, "checkout.stripe.com") };
    },
    async createPortal(input) {
      const session = await stripe.billingPortal.sessions.create(
        {
          customer: input.customerId,
          return_url: input.returnUrl,
          locale: input.locale,
          ...(config.portalConfigurationId
            ? { configuration: config.portalConfigurationId }
            : {}),
        },
        { idempotencyKey: input.requestId },
      );
      return { url: assertBillingUrl(session.url, "billing.stripe.com") };
    },
    async retrieveSubscription(subscriptionId) {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const customerId = objectId(subscription.customer, "cus_");
      if (!customerId || !isSupportedSubscriptionStatus(subscription.status)) {
        throw new Error("BILLING_PROVIDER_INVALID_RESPONSE");
      }
      const priceIds = [
        ...new Set(
          subscription.items.data.flatMap((item) =>
            providerId(item.price.id, "price_") ? [item.price.id] : [],
          ),
        ),
      ];
      const periodEnds = subscription.items.data.flatMap((item) => {
        const value = secondsToMilliseconds(item.current_period_end);
        return value === null ? [] : [value];
      });
      return {
        customerId,
        subscriptionId: subscription.id,
        priceIds,
        status: subscription.status,
        currentPeriodEndsAt:
          periodEnds.length === 0 ? null : Math.max(...periodEnds),
        trialEndsAt: secondsToMilliseconds(subscription.trial_end),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      };
    },
    async deleteCustomer(customerId, requestId) {
      const deleted = await stripe.customers.del(
        customerId,
        {},
        { idempotencyKey: `account-delete:${requestId}` },
      );
      if (deleted.id !== customerId || deleted.deleted !== true) {
        throw new Error("BILLING_PROVIDER_INVALID_RESPONSE");
      }
    },
  };
}

export function isHandledBillingWebhookType(type: string) {
  return billingWebhookEventTypes.includes(
    type as (typeof billingWebhookEventTypes)[number],
  );
}
