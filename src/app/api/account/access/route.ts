import { getAccountLifecyclePublicAvailability } from "@/lib/account-lifecycle/config";
import { createPostgresAccountLifecycleRepository } from "@/lib/account-lifecycle/repository";
import {
  createBillingAccountEntitlementAdapter,
  createBetterAuthAccountAdapter,
  createFreeAccountEntitlementAdapter,
} from "@/lib/auth/adapters";
import { resolveAccountApiAccess } from "@/lib/auth/account-api";
import {
  getAuthPublicAvailability,
  readAuthServerConfig,
} from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";
import { getBillingPublicAvailability } from "@/lib/billing/config";
import { createPostgresBillingRepository } from "@/lib/billing/repository";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const runtime = getAuthRuntime();
  const availability = getAuthPublicAvailability();
  if (!runtime || !availability.available) {
    return privateJsonResponse({ ok: false, code: "UNAVAILABLE" }, 503);
  }
  try {
    const billing = getBillingPublicAvailability(readAuthServerConfig());
    const accountLifecycle = getAccountLifecyclePublicAvailability();
    const billingRepository = billing.portal
      ? createPostgresBillingRepository(runtime.pool)
      : null;
    const response = await resolveAccountApiAccess({
      auth: createBetterAuthAccountAdapter(runtime.auth),
      entitlements: billingRepository
        ? createBillingAccountEntitlementAdapter(billingRepository)
        : createFreeAccountEntitlementAdapter(),
      availability,
      billing,
      accountLifecycle,
      lifecycle: accountLifecycle.resetSyncKey
        ? createPostgresAccountLifecycleRepository(runtime.pool)
        : undefined,
      headers: request.headers,
    });
    return privateJsonResponse(
      response,
      response.ok ? 200 : response.code === "INVALID_SESSION" ? 401 : 503,
    );
  } catch {
    return privateJsonResponse({ ok: false, code: "UNAVAILABLE" }, 503);
  }
}
