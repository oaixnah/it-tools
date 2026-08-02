const billingHosts = new Set(["checkout.stripe.com", "billing.stripe.com"]);

export function getBillingProviderUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !billingHosts.has(url.hostname)) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function navigateToBillingProvider(value: string) {
  const url = getBillingProviderUrl(value);
  if (!url) return false;
  window.location.assign(url);
  return true;
}
