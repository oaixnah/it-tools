import type { AuthServerConfig } from "@/lib/auth/config";

export const billingCheckoutIntervals = ["month", "year"] as const;

export type BillingCheckoutInterval = (typeof billingCheckoutIntervals)[number];

export interface BillingServerConfig {
  secretKey: string;
  webhookSecret: string;
  prices: Record<BillingCheckoutInterval, string>;
  portalConfigurationId: string | null;
  checkoutEnabled: boolean;
}

export interface BillingPublicAvailability {
  checkout: boolean;
  portal: boolean;
}

function nonEmpty(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function isProviderId(value: string | null, prefix: string) {
  return Boolean(
    value &&
    value.length <= 255 &&
    value.startsWith(prefix) &&
    /^[A-Za-z0-9_]+$/u.test(value),
  );
}

export function readBillingServerConfig(
  environment: NodeJS.ProcessEnv = process.env,
): BillingServerConfig | null {
  const secretKey = nonEmpty(environment.STRIPE_SECRET_KEY);
  const webhookSecret = nonEmpty(environment.STRIPE_WEBHOOK_SECRET);
  const monthlyPrice = nonEmpty(environment.STRIPE_PRO_MONTHLY_PRICE_ID);
  const yearlyPrice = nonEmpty(environment.STRIPE_PRO_YEARLY_PRICE_ID);
  const portalConfigurationId = nonEmpty(
    environment.STRIPE_PORTAL_CONFIGURATION_ID,
  );
  if (
    (!isProviderId(secretKey, "sk_test_") &&
      !isProviderId(secretKey, "sk_live_")) ||
    !isProviderId(webhookSecret, "whsec_") ||
    !isProviderId(monthlyPrice, "price_") ||
    !isProviderId(yearlyPrice, "price_") ||
    monthlyPrice === yearlyPrice ||
    (portalConfigurationId !== null &&
      !isProviderId(portalConfigurationId, "bpc_"))
  ) {
    return null;
  }

  return {
    secretKey: secretKey!,
    webhookSecret: webhookSecret!,
    prices: { month: monthlyPrice!, year: yearlyPrice! },
    portalConfigurationId,
    checkoutEnabled:
      environment.IT_TOOLS_PRO_SALES_ENABLED === "true" &&
      environment.IT_TOOLS_WORKFLOW_SYNC_ENABLED === "true",
  };
}

export function getBillingPublicAvailability(
  authConfig: AuthServerConfig | null,
  environment: NodeJS.ProcessEnv = process.env,
): BillingPublicAvailability {
  const config =
    authConfig?.deploymentRegion === "global"
      ? readBillingServerConfig(environment)
      : null;
  return {
    checkout: Boolean(config?.checkoutEnabled),
    portal: Boolean(config),
  };
}
