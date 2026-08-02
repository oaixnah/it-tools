import { NextResponse } from "next/server";

import {
  createBetterAuthAccountAdapter,
  createFreeAccountEntitlementAdapter,
} from "@/lib/auth/adapters";
import type { AccountAccessApiResponse } from "@/lib/auth/account-api";
import { resolveAccountApiAccess } from "@/lib/auth/account-api";
import { getAuthPublicAvailability } from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: AccountAccessApiResponse, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function GET(request: Request) {
  const runtime = getAuthRuntime();
  const availability = getAuthPublicAvailability();
  if (!runtime || !availability.available) {
    return respond({ ok: false, code: "UNAVAILABLE" }, 503);
  }
  try {
    const response = await resolveAccountApiAccess({
      auth: createBetterAuthAccountAdapter(runtime.auth),
      entitlements: createFreeAccountEntitlementAdapter(),
      availability,
      headers: request.headers,
    });
    return respond(
      response,
      response.ok ? 200 : response.code === "INVALID_SESSION" ? 401 : 503,
    );
  } catch {
    return respond({ ok: false, code: "UNAVAILABLE" }, 503);
  }
}
