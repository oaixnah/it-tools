import { isUuid } from "@/lib/pro/contracts";
import type { AuthServerConfig } from "@/lib/auth/config";
import {
  billingCheckoutIntervals,
  type BillingCheckoutInterval,
  type BillingServerConfig,
} from "./config";
import {
  isHandledBillingWebhookType,
  type BillingProviderAdapter,
} from "./provider";
import type { BillingRepository } from "./repository";

export const billingApiSchemaVersion = 1 as const;
export const billingRequestMaximumBytes = 2 * 1_024;
export const billingWebhookMaximumBytes = 256 * 1_024;
export const billingCheckoutLifetimeMs = 30 * 60 * 1_000;

export type BillingApiErrorCode =
  | "INVALID_REQUEST"
  | "UNAUTHENTICATED"
  | "RATE_LIMITED"
  | "NOT_FOUND"
  | "VERIFICATION_FAILED"
  | "UNAVAILABLE";

export type BillingApiResult =
  | {
      ok: true;
      url: string;
      trialIncluded?: boolean;
    }
  | {
      ok: false;
      code: BillingApiErrorCode;
      retryAfterSeconds?: number;
    };

export type BillingWebhookResult =
  | { ok: true; result: "applied" | "duplicate" | "ignored" }
  | {
      ok: false;
      code: "VERIFICATION_FAILED" | "RETRY" | "UNAVAILABLE";
    };

export interface BillingCheckoutRequest {
  schemaVersion: typeof billingApiSchemaVersion;
  requestId: string;
  interval: BillingCheckoutInterval;
  locale: "en" | "zh";
}

export interface BillingPortalRequest {
  schemaVersion: typeof billingApiSchemaVersion;
  requestId: string;
  locale: "en" | "zh";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(value: object, keys: readonly string[]) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return (
    actual.length === expected.length &&
    actual.every((key, index) => key === expected[index])
  );
}

export function parseBillingCheckoutRequest(
  value: unknown,
): BillingCheckoutRequest | null {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      "schemaVersion",
      "requestId",
      "interval",
      "locale",
    ]) ||
    value.schemaVersion !== billingApiSchemaVersion ||
    !isUuid(value.requestId) ||
    !billingCheckoutIntervals.includes(
      value.interval as BillingCheckoutInterval,
    ) ||
    !["en", "zh"].includes(String(value.locale))
  ) {
    return null;
  }
  return value as unknown as BillingCheckoutRequest;
}

export function parseBillingPortalRequest(
  value: unknown,
): BillingPortalRequest | null {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ["schemaVersion", "requestId", "locale"]) ||
    value.schemaVersion !== billingApiSchemaVersion ||
    !isUuid(value.requestId) ||
    !["en", "zh"].includes(String(value.locale))
  ) {
    return null;
  }
  return value as unknown as BillingPortalRequest;
}

function accountUrl(authConfig: AuthServerConfig, locale: "en" | "zh") {
  return new URL(`/${locale}/account`, authConfig.baseUrl);
}

function isHostedBillingUrl(value: string, hostname: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === hostname;
  } catch {
    return false;
  }
}

async function ensureCustomer({
  accountId,
  repository,
  provider,
  now,
}: {
  accountId: string;
  repository: BillingRepository;
  provider: BillingProviderAdapter;
  now: number;
}) {
  const existing = await repository.readCustomerId(accountId);
  if (existing) return existing;
  const created = await provider.createCustomer(accountId);
  return repository.saveCustomerId(accountId, created.customerId, now);
}

export async function createBillingCheckout({
  accountId,
  request,
  authConfig,
  billingConfig,
  repository,
  provider,
  now = Date.now(),
}: {
  accountId: string;
  request: BillingCheckoutRequest;
  authConfig: AuthServerConfig;
  billingConfig: BillingServerConfig;
  repository: BillingRepository;
  provider: BillingProviderAdapter;
  now?: number;
}): Promise<BillingApiResult> {
  if (
    !isUuid(accountId) ||
    !parseBillingCheckoutRequest(request) ||
    !billingConfig.checkoutEnabled
  ) {
    return { ok: false, code: "INVALID_REQUEST" };
  }
  try {
    const reservation = await repository.reserveOperation(
      accountId,
      request.requestId,
      "checkout",
      now,
    );
    if (reservation.status === "rate_limited") {
      return {
        ok: false,
        code: "RATE_LIMITED",
        retryAfterSeconds: reservation.retryAfterSeconds,
      };
    }
    const priceId = billingConfig.prices[request.interval];
    if (!(await provider.validatePrice(priceId, request.interval))) {
      return { ok: false, code: "UNAVAILABLE" };
    }
    const customerId = await ensureCustomer({
      accountId,
      repository,
      provider,
      now,
    });
    const expiresAt =
      (Math.floor(now / 1_000) + billingCheckoutLifetimeMs / 1_000) * 1_000;
    const trial = await repository.reserveCheckoutTrial(
      accountId,
      request.requestId,
      now,
      expiresAt,
    );
    if ("retryAfterSeconds" in trial) {
      return {
        ok: false,
        code: "RATE_LIMITED",
        retryAfterSeconds: trial.retryAfterSeconds,
      };
    }
    const returnUrl = accountUrl(authConfig, request.locale);
    const successUrl = new URL(returnUrl);
    successUrl.searchParams.set("billing", "success");
    const cancelUrl = new URL(returnUrl);
    cancelUrl.searchParams.set("billing", "canceled");
    const session = await provider.createCheckout({
      accountId,
      customerId,
      requestId: request.requestId,
      locale: request.locale,
      interval: request.interval,
      priceId,
      trialEligible: trial.eligible,
      expiresAt,
      successUrl: successUrl.href,
      cancelUrl: cancelUrl.href,
    });
    if (!isHostedBillingUrl(session.url, "checkout.stripe.com")) {
      return { ok: false, code: "UNAVAILABLE" };
    }
    return { ok: true, url: session.url, trialIncluded: trial.eligible };
  } catch {
    return { ok: false, code: "UNAVAILABLE" };
  }
}

export async function createBillingPortal({
  accountId,
  request,
  authConfig,
  repository,
  provider,
  now = Date.now(),
}: {
  accountId: string;
  request: BillingPortalRequest;
  authConfig: AuthServerConfig;
  repository: BillingRepository;
  provider: BillingProviderAdapter;
  now?: number;
}): Promise<BillingApiResult> {
  if (!isUuid(accountId) || !parseBillingPortalRequest(request)) {
    return { ok: false, code: "INVALID_REQUEST" };
  }
  try {
    const reservation = await repository.reserveOperation(
      accountId,
      request.requestId,
      "portal",
      now,
    );
    if (reservation.status === "rate_limited") {
      return {
        ok: false,
        code: "RATE_LIMITED",
        retryAfterSeconds: reservation.retryAfterSeconds,
      };
    }
    const customerId = await repository.readCustomerId(accountId);
    if (!customerId) return { ok: false, code: "NOT_FOUND" };
    const session = await provider.createPortal({
      customerId,
      requestId: request.requestId,
      locale: request.locale,
      returnUrl: accountUrl(authConfig, request.locale).href,
    });
    if (!isHostedBillingUrl(session.url, "billing.stripe.com")) {
      return { ok: false, code: "UNAVAILABLE" };
    }
    return { ok: true, url: session.url };
  } catch {
    return { ok: false, code: "UNAVAILABLE" };
  }
}

export async function processBillingWebhook({
  rawBody,
  signature,
  billingConfig,
  repository,
  provider,
  now = Date.now(),
}: {
  rawBody: string;
  signature: string;
  billingConfig: BillingServerConfig;
  repository: BillingRepository;
  provider: BillingProviderAdapter;
  now?: number;
}): Promise<BillingWebhookResult> {
  let event;
  try {
    event = await provider.verifyWebhook(rawBody, signature);
  } catch {
    return { ok: false, code: "VERIFICATION_FAILED" };
  }
  if (!isHandledBillingWebhookType(event.type)) {
    return { ok: true, result: "ignored" };
  }
  if (
    !/^evt_[A-Za-z0-9_]+$/u.test(event.id) ||
    !event.subscriptionId ||
    !/^sub_[A-Za-z0-9_]+$/u.test(event.subscriptionId) ||
    !Number.isSafeInteger(event.createdAt) ||
    event.createdAt < 0 ||
    event.createdAt > now + 5 * 60 * 1_000
  ) {
    return { ok: false, code: "VERIFICATION_FAILED" };
  }

  let claimed = false;
  try {
    const claim = await repository.claimWebhookEvent(
      event.id,
      event.createdAt,
      now,
    );
    if (claim === "processed") return { ok: true, result: "duplicate" };
    if (claim === "busy") return { ok: false, code: "RETRY" };
    claimed = true;
    const subscription = await provider.retrieveSubscription(
      event.subscriptionId,
    );
    if (subscription.subscriptionId !== event.subscriptionId) {
      throw new Error("BILLING_SUBSCRIPTION_MISMATCH");
    }
    const knownPrice =
      subscription.priceIds.length === 1 &&
      Object.values(billingConfig.prices).includes(subscription.priceIds[0]);
    const result = await repository.applySubscription({
      sourceCustomerId: subscription.customerId,
      sourceSubscriptionId: subscription.subscriptionId,
      sourceEventId: event.id,
      sourceEventCreatedAt: event.createdAt,
      plan: "pro",
      status: knownPrice ? subscription.status : "incomplete",
      currentPeriodEndsAt: subscription.currentPeriodEndsAt,
      trialEndsAt: subscription.trialEndsAt,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      updatedAt: Math.max(now, event.createdAt),
    });
    return { ok: true, result };
  } catch {
    if (claimed) {
      try {
        await repository.failWebhookEvent(event.id, now);
      } catch {
        // Stripe will retry the non-2xx response; do not expose database details.
      }
    }
    return { ok: false, code: "UNAVAILABLE" };
  }
}
