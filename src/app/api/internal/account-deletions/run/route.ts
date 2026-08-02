import { NextResponse } from "next/server";

import { runAccountDeletionJobs } from "@/lib/account-lifecycle/jobs";
import { getAccountLifecycleRuntime } from "@/lib/account-lifecycle/runtime";
import { hasAccountDeletionWorkerAuthorization } from "@/lib/account-lifecycle/worker-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function POST(request: Request) {
  const lifecycle = getAccountLifecycleRuntime();
  if (!lifecycle?.deletionWorkerConfig || !lifecycle.deletionLedger) {
    return respond({ ok: false, error: "UNAVAILABLE" }, 503);
  }
  if (
    !hasAccountDeletionWorkerAuthorization(
      request.headers,
      lifecycle.deletionWorkerConfig.workerSecret,
    )
  ) {
    return respond({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  try {
    const result = await runAccountDeletionJobs({
      repository: lifecycle.repository,
      ledger: lifecycle.deletionLedger,
      billingCleanup: lifecycle.billingCleanup,
      deploymentRegion: lifecycle.deletionWorkerConfig.deploymentRegion,
      workerId: crypto.randomUUID(),
    });
    return respond({ ok: true, ...result }, 200);
  } catch {
    return respond({ ok: false, error: "UNAVAILABLE" }, 503);
  }
}
