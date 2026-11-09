import { NextResponse } from "next/server";

import { getAuthRuntime } from "@/lib/auth/server";
import {
  evaluateDeploymentConfiguration,
  readDeploymentReadinessKeyring,
} from "@/lib/deployment-readiness/config";
import { probeDeploymentReadiness } from "@/lib/deployment-readiness/database";
import { hasDeploymentReadinessAuthorization } from "@/lib/deployment-readiness/http";
import { createInternalAccessGuard } from "@/lib/security/internal-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const checkInternalAccess = createInternalAccessGuard("deployment-readiness");

function respond(body: object, status: number, retryAfter?: number) {
  const headers: Record<string, string> = {
    "Cache-Control": "private, no-store, max-age=0",
  };
  if (retryAfter) headers["Retry-After"] = String(retryAfter);
  return NextResponse.json(body, { status, headers });
}

export async function GET(request: Request) {
  const access = checkInternalAccess(request.headers);
  if (!access.ok) {
    return respond(
      { ok: false, error: access.code },
      access.status,
      access.retryAfter,
    );
  }
  const keyring = readDeploymentReadinessKeyring();
  if (!keyring) {
    return respond({ ok: false, error: "UNAVAILABLE" }, 503);
  }
  if (!hasDeploymentReadinessAuthorization(request.headers, keyring)) {
    return respond({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  try {
    const configuration = evaluateDeploymentConfiguration();
    const database = getAuthRuntime()?.pool ?? null;
    const report = await probeDeploymentReadiness({
      report: configuration,
      database,
    });
    return respond(report, report.ok ? 200 : 503);
  } catch {
    return respond({ ok: false, error: "UNAVAILABLE" }, 503);
  }
}
