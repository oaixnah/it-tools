import {
  hasTrustedBillingOrigin,
  readBillingAccountId,
  readBillingJsonBody,
} from "@/lib/billing/http";
import { getBillingRuntime } from "@/lib/billing/runtime";
import {
  createBillingCheckout,
  parseBillingCheckoutRequest,
} from "@/lib/billing/service";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const billing = getBillingRuntime();
  if (!billing || !billing.billingConfig.checkoutEnabled) {
    return privateJsonResponse({ ok: false, code: "UNAVAILABLE" }, 503);
  }
  if (!hasTrustedBillingOrigin(request, billing.authConfig)) {
    return privateJsonResponse({ ok: false, code: "INVALID_REQUEST" }, 400);
  }
  const accountId = await readBillingAccountId(billing.auth, request.headers);
  if (!accountId) {
    return privateJsonResponse({ ok: false, code: "UNAUTHENTICATED" }, 401);
  }
  const body = parseBillingCheckoutRequest(await readBillingJsonBody(request));
  if (!body) {
    return privateJsonResponse({ ok: false, code: "INVALID_REQUEST" }, 400);
  }
  const result = await createBillingCheckout({
    accountId,
    request: body,
    authConfig: billing.authConfig,
    billingConfig: billing.billingConfig,
    repository: billing.repository,
    provider: billing.provider,
  });
  return privateJsonResponse(
    result,
    result.ok
      ? 201
      : result.code === "RATE_LIMITED"
        ? 429
        : result.code === "INVALID_REQUEST"
          ? 400
          : 503,
    {
      retryAfterSeconds: result.ok ? undefined : result.retryAfterSeconds,
    },
  );
}
