import { NextResponse } from "next/server";

import {
  automationApiSchemaVersion,
  parseRevokeAutomationApiKeyRequest,
} from "@/lib/automation-api/contracts";
import {
  hasTrustedAutomationApiOrigin,
  readAutomationApiJsonBody,
} from "@/lib/automation-api/http";
import { getAutomationApiRuntime } from "@/lib/automation-api/runtime";
import { revokeAutomationApiKey } from "@/lib/automation-api/service";
import { readAccountLifecycleSession } from "@/lib/account-lifecycle/http";
import { isUuid } from "@/lib/pro/contracts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

function statusFor(error: string) {
  return error === "UNAUTHENTICATED"
    ? 401
    : error === "REAUTHENTICATION_REQUIRED" || error === "ENTITLEMENT_REQUIRED"
      ? 403
      : error === "INVALID_REQUEST"
        ? 400
        : 503;
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ keyId: string }> },
) {
  const automation = getAutomationApiRuntime();
  if (!automation) {
    return respond(
      {
        schemaVersion: automationApiSchemaVersion,
        ok: false,
        error: "UNAVAILABLE",
        requestId: null,
      },
      503,
    );
  }
  const { keyId } = await params;
  const body = parseRevokeAutomationApiKeyRequest(
    await readAutomationApiJsonBody(request, 1_024),
  );
  if (
    !isUuid(keyId) ||
    !body ||
    !hasTrustedAutomationApiOrigin(request, automation.authConfig)
  ) {
    return respond(
      {
        schemaVersion: automationApiSchemaVersion,
        ok: false,
        error: "INVALID_REQUEST",
        requestId: body?.requestId ?? null,
      },
      400,
    );
  }
  const result = await revokeAutomationApiKey({
    session: await readAccountLifecycleSession(
      automation.auth,
      request.headers,
    ),
    keyId,
    request: body,
    repository: automation.repository,
    entitlements: automation.entitlements,
    hmacKeyring: automation.config.hmacKeyring,
  });
  return respond(result, result.ok ? 202 : statusFor(result.error));
}
