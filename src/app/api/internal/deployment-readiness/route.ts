import { getAuthRuntime } from "@/lib/auth/server";
import {
  evaluateDeploymentConfiguration,
  readDeploymentReadinessKeyring,
} from "@/lib/deployment-readiness/config";
import { probeDeploymentReadiness } from "@/lib/deployment-readiness/database";
import { hasDeploymentReadinessAuthorization } from "@/lib/deployment-readiness/http";
import { createInternalAccessGuard } from "@/lib/security/internal-access";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const checkInternalAccess = createInternalAccessGuard("deployment-readiness");

export async function GET(request: Request) {
  const access = checkInternalAccess(request.headers);
  if (!access.ok) {
    return privateJsonResponse(
      { ok: false, error: access.code },
      access.status,
      { retryAfterSeconds: access.retryAfter },
    );
  }
  const keyring = readDeploymentReadinessKeyring();
  if (!keyring) {
    return privateJsonResponse({ ok: false, error: "UNAVAILABLE" }, 503);
  }
  if (!hasDeploymentReadinessAuthorization(request.headers, keyring)) {
    return privateJsonResponse({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  try {
    const configuration = evaluateDeploymentConfiguration();
    const database = getAuthRuntime()?.pool ?? null;
    const report = await probeDeploymentReadiness({
      report: configuration,
      database,
    });
    return privateJsonResponse(report, report.ok ? 200 : 503);
  } catch {
    return privateJsonResponse({ ok: false, error: "UNAVAILABLE" }, 503);
  }
}
