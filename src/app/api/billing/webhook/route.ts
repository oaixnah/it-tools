import { getBillingRuntime } from "@/lib/billing/runtime";
import {
  billingWebhookMaximumBytes,
  processBillingWebhook,
} from "@/lib/billing/service";
import { readBoundedTextBody } from "@/lib/server/request";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const billing = getBillingRuntime();
  if (!billing) {
    return privateJsonResponse({ ok: false, code: "UNAVAILABLE" }, 503);
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return privateJsonResponse({ ok: false, code: "VERIFICATION_FAILED" }, 400);
  }
  const rawBody = await readBoundedTextBody(
    request,
    billingWebhookMaximumBytes,
  );
  if (rawBody === null) {
    return privateJsonResponse({ ok: false, code: "VERIFICATION_FAILED" }, 400);
  }
  const result = await processBillingWebhook({
    rawBody,
    signature,
    billingConfig: billing.billingConfig,
    repository: billing.repository,
    provider: billing.provider,
  });
  if (result.ok) return privateJsonResponse({ ok: true }, 202);
  return privateJsonResponse(
    { ok: false, code: result.code === "RETRY" ? "UNAVAILABLE" : result.code },
    result.code === "VERIFICATION_FAILED" ? 400 : 503,
  );
}
