import { NextResponse } from "next/server";

import { getBillingRuntime } from "@/lib/billing/runtime";
import {
  billingWebhookMaximumBytes,
  processBillingWebhook,
} from "@/lib/billing/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function POST(request: Request) {
  const billing = getBillingRuntime();
  if (!billing) return respond({ ok: false, code: "UNAVAILABLE" }, 503);
  const signature = request.headers.get("stripe-signature");
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (
    !signature ||
    !Number.isSafeInteger(contentLength) ||
    contentLength < 0 ||
    contentLength > billingWebhookMaximumBytes
  ) {
    return respond({ ok: false, code: "VERIFICATION_FAILED" }, 400);
  }
  const rawBody = await request.text();
  if (
    new TextEncoder().encode(rawBody).byteLength > billingWebhookMaximumBytes
  ) {
    return respond({ ok: false, code: "VERIFICATION_FAILED" }, 400);
  }
  const result = await processBillingWebhook({
    rawBody,
    signature,
    billingConfig: billing.billingConfig,
    repository: billing.repository,
    provider: billing.provider,
  });
  if (result.ok) return respond({ ok: true }, 202);
  return respond(
    { ok: false, code: result.code === "RETRY" ? "UNAVAILABLE" : result.code },
    result.code === "VERIFICATION_FAILED" ? 400 : 503,
  );
}
