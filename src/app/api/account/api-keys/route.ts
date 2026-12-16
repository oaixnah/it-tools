import {
  automationApiSchemaVersion,
  parseCreateAutomationApiKeyRequest,
} from "@/lib/automation-api/contracts";
import {
  hasTrustedAutomationApiOrigin,
  readAutomationApiJsonBody,
} from "@/lib/automation-api/http";
import { getAutomationApiRuntime } from "@/lib/automation-api/runtime";
import {
  createAutomationApiKey,
  listAutomationApiKeys,
} from "@/lib/automation-api/service";
import { readAccountLifecycleSession } from "@/lib/account-lifecycle/http";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function statusFor(error: string) {
  return error === "UNAUTHENTICATED"
    ? 401
    : error === "REAUTHENTICATION_REQUIRED" || error === "ENTITLEMENT_REQUIRED"
      ? 403
      : error === "QUOTA_EXCEEDED"
        ? 409
        : error === "INVALID_REQUEST"
          ? 400
          : 503;
}

export async function GET(request: Request) {
  const automation = getAutomationApiRuntime();
  if (!automation) {
    return privateJsonResponse(
      {
        schemaVersion: automationApiSchemaVersion,
        ok: false,
        error: "UNAVAILABLE",
        requestId: null,
      },
      503,
    );
  }
  const result = await listAutomationApiKeys({
    session: await readAccountLifecycleSession(
      automation.auth,
      request.headers,
    ),
    repository: automation.repository,
    entitlements: automation.entitlements,
  });
  return privateJsonResponse(result, result.ok ? 200 : statusFor(result.error));
}

export async function POST(request: Request) {
  const automation = getAutomationApiRuntime();
  if (!automation) {
    return privateJsonResponse(
      {
        schemaVersion: automationApiSchemaVersion,
        ok: false,
        error: "UNAVAILABLE",
        requestId: null,
      },
      503,
    );
  }
  const body = parseCreateAutomationApiKeyRequest(
    await readAutomationApiJsonBody(request, 2 * 1_024),
  );
  if (!body || !hasTrustedAutomationApiOrigin(request, automation.authConfig)) {
    return privateJsonResponse(
      {
        schemaVersion: automationApiSchemaVersion,
        ok: false,
        error: "INVALID_REQUEST",
        requestId: body?.requestId ?? null,
      },
      400,
    );
  }
  const result = await createAutomationApiKey({
    session: await readAccountLifecycleSession(
      automation.auth,
      request.headers,
    ),
    request: body,
    repository: automation.repository,
    entitlements: automation.entitlements,
    hmacKeyring: automation.config.hmacKeyring,
  });
  return privateJsonResponse(result, result.ok ? 201 : statusFor(result.error));
}
