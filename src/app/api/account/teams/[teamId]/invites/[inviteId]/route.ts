import { NextResponse } from "next/server";

import { readAccountLifecycleSession } from "@/lib/account-lifecycle/http";
import {
  parseTeamMutationRequest,
  teamSpaceSchemaVersion,
} from "@/lib/team-spaces/contracts";
import {
  hasTrustedTeamSpacesOrigin,
  readTeamSpacesJsonBody,
} from "@/lib/team-spaces/http";
import { getTeamSpacesRuntime } from "@/lib/team-spaces/runtime";
import { revokeTeamInvite } from "@/lib/team-spaces/service";
import { isUuid } from "@/lib/pro/contracts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ teamId: string; inviteId: string }> },
) {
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
  const { teamId, inviteId } = await params;
  const body = parseTeamMutationRequest(
    await readTeamSpacesJsonBody(request, 1_024),
  );
  if (
    !isUuid(teamId) ||
    !isUuid(inviteId) ||
    !body ||
    !hasTrustedTeamSpacesOrigin(request, teams.authConfig)
  ) {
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
  const result = await revokeTeamInvite({
    session: await readAccountLifecycleSession(teams.auth, request.headers),
    teamId,
    inviteId,
    request: body,
    repository: teams.repository,
    entitlements: teams.entitlements,
    hmacKeyring: teams.config.inviteHmacKeyring,
  });
  const status = result.ok
    ? 202
    : result.error === "UNAUTHENTICATED"
      ? 401
      : result.error === "REAUTHENTICATION_REQUIRED" ||
          result.error === "FORBIDDEN"
        ? 403
        : result.error === "NOT_FOUND"
          ? 404
          : result.error === "INVALID_REQUEST"
            ? 400
            : 503;
  return respond(result, status);
}
