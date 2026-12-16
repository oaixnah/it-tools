import {
  accountLifecycleSchemaVersion,
  parseAccountLifecycleRequest,
} from "@/lib/account-lifecycle/contracts";
import {
  hasTrustedAccountLifecycleOrigin,
  readAccountLifecycleJsonBody,
  readAccountLifecycleSession,
} from "@/lib/account-lifecycle/http";
import { getAccountLifecycleRuntime } from "@/lib/account-lifecycle/runtime";
import { resetEncryptedSyncKey } from "@/lib/account-lifecycle/service";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const runtime = getAccountLifecycleRuntime();
  if (!runtime) {
    return privateJsonResponse(
      {
        schemaVersion: accountLifecycleSchemaVersion,
        ok: false,
        error: "UNAVAILABLE",
        requestId: null,
      },
      503,
    );
  }
  const body = parseAccountLifecycleRequest(
    await readAccountLifecycleJsonBody(request),
    "reset-sync-key",
  );
  if (!body || !hasTrustedAccountLifecycleOrigin(request, runtime.authConfig)) {
    return privateJsonResponse(
      {
        schemaVersion: accountLifecycleSchemaVersion,
        ok: false,
        error: "INVALID_REQUEST",
        requestId: body?.requestId ?? null,
      },
      400,
    );
  }
  const result = await resetEncryptedSyncKey({
    session: await readAccountLifecycleSession(runtime.auth, request.headers),
    requestId: body.requestId,
    repository: runtime.repository,
  });
  return privateJsonResponse(
    result,
    result.ok
      ? 202
      : result.error === "UNAUTHENTICATED"
        ? 401
        : result.error === "REAUTHENTICATION_REQUIRED"
          ? 403
          : result.error === "INVALID_REQUEST"
            ? 400
            : 503,
  );
}
