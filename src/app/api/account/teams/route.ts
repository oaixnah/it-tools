import { NextResponse } from "next/server";

import { readAccountLifecycleSession } from "@/lib/account-lifecycle/http";
import {
  parseCreateTeamRequest,
  teamSpaceSchemaVersion,
} from "@/lib/team-spaces/contracts";
import {
  hasTrustedTeamSpacesOrigin,
  readTeamSpacesJsonBody,
} from "@/lib/team-spaces/http";
import { getTeamSpacesRuntime } from "@/lib/team-spaces/runtime";
import { createTeamSpace, listTeamSpaces } from "@/lib/team-spaces/service";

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
    : error === "REAUTHENTICATION_REQUIRED" ||
        error === "ENTITLEMENT_REQUIRED" ||
        error === "FORBIDDEN"
      ? 403
      : error === "NOT_FOUND"
        ? 404
        : error === "QUOTA_EXCEEDED"
          ? 409
          : error === "INVALID_REQUEST"
            ? 400
            : 503;
}

export async function GET(request: Request) {
  const teams = getTeamSpacesRuntime();
  if (!teams) {
    return respond(
      {
        schemaVersion: teamSpaceSchemaVersion,
        ok: false,
        error: "UNAVAILABLE",
        requestId: null,
      },
      503,
    );
  }
  const result = await listTeamSpaces({
    session: await readAccountLifecycleSession(teams.auth, request.headers),
    repository: teams.repository,
    entitlements: teams.entitlements,
  });
  return respond(result, result.ok ? 200 : statusFor(result.error));
}

export async function POST(request: Request) {
  const teams = getTeamSpacesRuntime();
  if (!teams) {
    return respond(
      {
        schemaVersion: teamSpaceSchemaVersion,
        ok: false,
        error: "UNAVAILABLE",
        requestId: null,
      },
      503,
    );
  }
  const body = parseCreateTeamRequest(
    await readTeamSpacesJsonBody(request, 2 * 1_024),
  );
  if (!body || !hasTrustedTeamSpacesOrigin(request, teams.authConfig)) {
    return respond(
      {
        schemaVersion: teamSpaceSchemaVersion,
        ok: false,
        error: "INVALID_REQUEST",
        requestId: body?.requestId ?? null,
      },
      400,
    );
  }
  const result = await createTeamSpace({
    session: await readAccountLifecycleSession(teams.auth, request.headers),
    request: body,
    repository: teams.repository,
    entitlements: teams.entitlements,
    hmacKeyring: teams.config.inviteHmacKeyring,
  });
  return respond(result, result.ok ? 201 : statusFor(result.error));
}
