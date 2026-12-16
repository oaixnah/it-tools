import { runAccountDeletionJobs } from "@/lib/account-lifecycle/jobs";
import { getAccountLifecycleRuntime } from "@/lib/account-lifecycle/runtime";
import { hasAccountDeletionWorkerAuthorization } from "@/lib/account-lifecycle/worker-http";
import { createInternalAccessGuard } from "@/lib/security/internal-access";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const checkInternalAccess = createInternalAccessGuard("account-deletions-run");

export async function POST(request: Request) {
  const access = checkInternalAccess(request.headers);
  if (!access.ok) {
    return privateJsonResponse(
      { ok: false, error: access.code },
      access.status,
      { retryAfterSeconds: access.retryAfter },
    );
  }
  const lifecycle = getAccountLifecycleRuntime();
  if (!lifecycle?.deletionWorkerConfig || !lifecycle.deletionLedger) {
    return privateJsonResponse({ ok: false, error: "UNAVAILABLE" }, 503);
  }
  if (
    !hasAccountDeletionWorkerAuthorization(
      request.headers,
      lifecycle.deletionWorkerConfig.workerSecret,
    )
  ) {
    return privateJsonResponse({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  try {
    const result = await runAccountDeletionJobs({
      repository: lifecycle.repository,
      ledger: lifecycle.deletionLedger,
      billingCleanup: lifecycle.billingCleanup,
      deploymentRegion: lifecycle.deletionWorkerConfig.deploymentRegion,
      workerId: crypto.randomUUID(),
    });
    return privateJsonResponse({ ok: true, ...result }, 200);
  } catch {
    return privateJsonResponse({ ok: false, error: "UNAVAILABLE" }, 503);
  }
}
