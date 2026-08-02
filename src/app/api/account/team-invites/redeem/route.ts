import { NextResponse } from "next/server";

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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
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
  const body = parseRedeemTeamInviteRequest(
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
  return respond(result, status);
}
