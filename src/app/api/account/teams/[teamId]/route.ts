import { readAccountLifecycleSession } from "@/lib/account-lifecycle/http";
import {
  parseDeleteTeamRequest,
  teamSpaceSchemaVersion,
} from "@/lib/team-spaces/contracts";
import {
  hasTrustedTeamSpacesOrigin,
  readTeamSpacesJsonBody,
} from "@/lib/team-spaces/http";
import { getTeamSpacesRuntime } from "@/lib/team-spaces/runtime";
import { deleteTeamSpace } from "@/lib/team-spaces/service";
import { isUuid } from "@/lib/pro/contracts";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ teamId: string }> },
) {
  const teams = getTeamSpacesRuntime();
  if (!teams) {
    return privateJsonResponse(
      {
        schemaVersion: teamSpaceSchemaVersion,
        ok: false,
        error: "UNAVAILABLE",
        requestId: null,
      },
      503,
    );
  }
  const { teamId } = await params;
  const body = parseDeleteTeamRequest(
    await readTeamSpacesJsonBody(request, 1_024),
  );
  if (
    !isUuid(teamId) ||
    !body ||
    !hasTrustedTeamSpacesOrigin(request, teams.authConfig)
  ) {
    return privateJsonResponse(
      {
        schemaVersion: teamSpaceSchemaVersion,
        ok: false,
        error: "INVALID_REQUEST",
        requestId: body?.requestId ?? null,
      },
      400,
    );
  }
  const result = await deleteTeamSpace({
    session: await readAccountLifecycleSession(teams.auth, request.headers),
    teamId,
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
  return privateJsonResponse(result, status);
}
