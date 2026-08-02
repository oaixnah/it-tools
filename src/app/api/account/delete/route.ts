import { NextResponse } from "next/server";

import {
  accountLifecycleSchemaVersion,
  parseAccountLifecycleRequest,
  type AccountLifecycleResponse,
} from "@/lib/account-lifecycle/contracts";
import {
  hasTrustedAccountLifecycleOrigin,
  readAccountLifecycleJsonBody,
  readAccountLifecycleSession,
} from "@/lib/account-lifecycle/http";
import { getAccountLifecycleRuntime } from "@/lib/account-lifecycle/runtime";
import { deleteAccount } from "@/lib/account-lifecycle/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: AccountLifecycleResponse, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function POST(request: Request) {
  const runtime = getAccountLifecycleRuntime();
  if (!runtime) {
    return respond(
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
    "delete-account",
  );
  if (!body || !hasTrustedAccountLifecycleOrigin(request, runtime.authConfig)) {
    return respond(
      {
        schemaVersion: accountLifecycleSchemaVersion,
        ok: false,
        error: "INVALID_REQUEST",
        requestId: body?.requestId ?? null,
      },
      400,
    );
  }
  const result = await deleteAccount({
    session: await readAccountLifecycleSession(runtime.auth, request.headers),
    requestId: body.requestId,
    repository: runtime.repository,
    billingCleanup: runtime.billingCleanup,
    deletionSecret: runtime.lifecycleConfig.deletionSecret,
    deploymentRegion: runtime.lifecycleConfig.deploymentRegion,
  });
  return respond(
    result,
    result.ok
      ? 202
      : result.error === "UNAUTHENTICATED"
        ? 401
        : result.error === "REAUTHENTICATION_REQUIRED"
          ? 403
          : result.error === "INVALID_REQUEST"
            ? 400
            : result.error === "EXTERNAL_CLEANUP_FAILED"
              ? 502
              : 503,
  );
}
