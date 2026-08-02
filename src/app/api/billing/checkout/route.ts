import { NextResponse } from "next/server";

import {
  hasTrustedBillingOrigin,
  readBillingAccountId,
  readBillingJsonBody,
} from "@/lib/billing/http";
import { getBillingRuntime } from "@/lib/billing/runtime";
import {
  createBillingCheckout,
  parseBillingCheckoutRequest,
  type BillingApiResult,
} from "@/lib/billing/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: BillingApiResult, status: number) {
  const headers: Record<string, string> = {
    "Cache-Control": "private, no-store, max-age=0",
  };
  if (!body.ok && body.retryAfterSeconds) {
    headers["Retry-After"] = String(body.retryAfterSeconds);
  }
  return NextResponse.json(body, { status, headers });
}

export async function POST(request: Request) {
  const billing = getBillingRuntime();
  if (!billing || !billing.billingConfig.checkoutEnabled) {
    return respond({ ok: false, code: "UNAVAILABLE" }, 503);
  }
  if (!hasTrustedBillingOrigin(request, billing.authConfig)) {
    return respond({ ok: false, code: "INVALID_REQUEST" }, 400);
  }
  const accountId = await readBillingAccountId(billing.auth, request.headers);
  if (!accountId) {
    return respond({ ok: false, code: "UNAUTHENTICATED" }, 401);
  }
  const body = parseBillingCheckoutRequest(await readBillingJsonBody(request));
  if (!body) return respond({ ok: false, code: "INVALID_REQUEST" }, 400);
  const result = await createBillingCheckout({
    accountId,
    request: body,
    authConfig: billing.authConfig,
    billingConfig: billing.billingConfig,
    repository: billing.repository,
    provider: billing.provider,
  });
  return respond(
    result,
    result.ok
      ? 201
      : result.code === "RATE_LIMITED"
        ? 429
        : result.code === "INVALID_REQUEST"
          ? 400
          : 503,
  );
}
