import { NextResponse } from "next/server";

import {
  automationApiRequestMaximumBytes,
  automationApiSchemaVersion,
  parseRunJsonAutomationRequest,
} from "@/lib/automation-api/contracts";
import {
  readAutomationApiBearerToken,
  readAutomationApiJsonBody,
} from "@/lib/automation-api/http";
import { getAutomationApiRuntime } from "@/lib/automation-api/runtime";
import { runJsonAutomation } from "@/lib/automation-api/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: object, status: number, retryAfterSeconds?: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      ...(retryAfterSeconds
        ? { "Retry-After": String(retryAfterSeconds) }
        : {}),
    },
  });
}

function statusFor(error: string) {
  return error === "UNAUTHENTICATED"
    ? 401
    : error === "ENTITLEMENT_REQUIRED"
      ? 403
      : error === "RATE_LIMITED"
        ? 429
        : error === "EXECUTION_FAILED"
          ? 422
          : error === "INVALID_REQUEST"
            ? 400
            : 503;
}

export async function POST(request: Request) {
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
  const body = parseRunJsonAutomationRequest(
    await readAutomationApiJsonBody(request, automationApiRequestMaximumBytes),
  );
  if (!body) {
    return respond(
      {
        schemaVersion: automationApiSchemaVersion,
        ok: false,
        error: "INVALID_REQUEST",
        requestId: null,
      },
      400,
    );
  }
  const result = await runJsonAutomation({
    token: readAutomationApiBearerToken(request.headers),
    request: body,
    repository: automation.repository,
    entitlements: automation.entitlements,
    hmacKeyring: automation.config.hmacKeyring,
  });
  return respond(
    result,
    result.ok ? 200 : statusFor(result.error),
    result.ok ? undefined : result.retryAfterSeconds,
  );
}
