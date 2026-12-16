import { readAccountLifecycleSession } from "@/lib/account-lifecycle/http";
import {
  parseRedeemTeamInviteRequest,
  teamSpaceSchemaVersion,
} from "@/lib/team-spaces/contracts";
import {
  hasTrustedTeamSpacesOrigin,
  readTeamSpacesJsonBody,
} from "@/lib/team-spaces/http";
import { getTeamSpacesRuntime } from "@/lib/team-spaces/runtime";
import { redeemTeamInvite } from "@/lib/team-spaces/service";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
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
  const body = parseRedeemTeamInviteRequest(
    await readTeamSpacesJsonBody(request, 2 * 1_024),
  );
  if (!body || !hasTrustedTeamSpacesOrigin(request, teams.authConfig)) {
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
  const result = await redeemTeamInvite({
    session: await readAccountLifecycleSession(teams.auth, request.headers),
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
          result.error === "ENTITLEMENT_REQUIRED"
        ? 403
        : result.error === "INVITE_EXPIRED"
          ? 410
          : result.error === "QUOTA_EXCEEDED"
            ? 409
            : result.error === "INVALID_REQUEST"
              ? 400
              : 503;
  return privateJsonResponse(result, status);
}
