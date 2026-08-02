import { NextResponse } from "next/server";

import { readAccountLifecycleSession } from "@/lib/account-lifecycle/http";
import { isUuid } from "@/lib/pro/contracts";
import {
  parseTeamMutationRequest,
  parseUpdateTeamMemberRoleRequest,
  teamSpaceSchemaVersion,
} from "@/lib/team-spaces/contracts";
import {
  hasTrustedTeamSpacesOrigin,
  readTeamSpacesJsonBody,
} from "@/lib/team-spaces/http";
import { getTeamSpacesRuntime } from "@/lib/team-spaces/runtime";
import {
  removeTeamMember,
  updateTeamMemberRole,
} from "@/lib/team-spaces/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

function statusFor(result: { ok: boolean; error?: string }) {
  if (result.ok) return 202;
  return result.error === "UNAUTHENTICATED"
    ? 401
    : result.error === "REAUTHENTICATION_REQUIRED" ||
        result.error === "ENTITLEMENT_REQUIRED" ||
        result.error === "FORBIDDEN"
      ? 403
      : result.error === "NOT_FOUND"
        ? 404
        : result.error === "INVALID_REQUEST"
          ? 400
          : 503;
}

async function context(
  request: Request,
  params: Promise<{ teamId: string; accountId: string }>,
) {
  const teams = getTeamSpacesRuntime();
  const { teamId, accountId } = await params;
  return { teams, teamId, accountId, request };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ teamId: string; accountId: string }> },
) {
  const { teams, teamId, accountId } = await context(request, params);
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
  const body = parseUpdateTeamMemberRoleRequest(
    await readTeamSpacesJsonBody(request, 1_024),
  );
  if (
    !isUuid(teamId) ||
    !isUuid(accountId) ||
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
  const result = await updateTeamMemberRole({
    session: await readAccountLifecycleSession(teams.auth, request.headers),
    teamId,
    targetAccountId: accountId,
    request: body,
    repository: teams.repository,
    entitlements: teams.entitlements,
    hmacKeyring: teams.config.inviteHmacKeyring,
  });
  return respond(result, statusFor(result));
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ teamId: string; accountId: string }> },
) {
  const { teams, teamId, accountId } = await context(request, params);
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
  const body = parseTeamMutationRequest(
    await readTeamSpacesJsonBody(request, 1_024),
  );
  if (
    !isUuid(teamId) ||
    !isUuid(accountId) ||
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
  const result = await removeTeamMember({
    session: await readAccountLifecycleSession(teams.auth, request.headers),
    teamId,
    targetAccountId: accountId,
    request: body,
    repository: teams.repository,
    entitlements: teams.entitlements,
    hmacKeyring: teams.config.inviteHmacKeyring,
  });
  return respond(result, statusFor(result));
}
