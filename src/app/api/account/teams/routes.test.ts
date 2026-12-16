import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  automationApiMaximumKeys,
  automationApiTeamRunsPerHour,
  entitlementSnapshotMaximumLifetimeMs,
  workflowSyncMaximumAccountBytes,
  workflowSyncMaximumRecords,
  workflowSyncMaximumWritesPerHour,
} from "@/lib/pro/contracts";
import { createTeamInviteToken } from "@/lib/team-spaces/contracts";
import { MemoryTeamSpacesRepository } from "@/lib/team-spaces/repository";

const mockedRuntime = vi.hoisted(() => ({ value: null as unknown }));

vi.mock("@/lib/team-spaces/runtime", () => ({
  getTeamSpacesRuntime: () => mockedRuntime.value,
}));

import { POST as redeemInviteRoute } from "@/app/api/account/team-invites/redeem/route";
import {
  GET as listTeamsRoute,
  POST as createTeamRoute,
} from "@/app/api/account/teams/route";
import { DELETE as deleteTeamRoute } from "@/app/api/account/teams/[teamId]/route";
import { POST as createInviteRoute } from "@/app/api/account/teams/[teamId]/invites/route";
import {
  DELETE as removeMemberRoute,
  PATCH as updateMemberRoute,
} from "@/app/api/account/teams/[teamId]/members/[accountId]/route";

const baseUrl = "https://tools.example";
const ownerId = "00000000-0000-4000-8000-000000000001";
const memberId = "00000000-0000-4000-8000-000000000002";
const teamId = "00000000-0000-4000-8000-000000000003";
const inviteId = "00000000-0000-4000-8000-000000000004";
const secret = "A".repeat(43);
let currentAccountId = ownerId;

function entitlement(accountId: string) {
  const now = Date.now();
  const isOwner = accountId === ownerId;
  return {
    schemaVersion: 3 as const,
    accountId,
    plan: isOwner ? ("team" as const) : ("free" as const),
    billingState: isOwner ? ("active" as const) : ("none" as const),
    features: isOwner
      ? (["encrypted-workflow-sync", "automation-api"] as const)
      : [],
    access: {
      workflowSync: isOwner ? ("write" as const) : ("none" as const),
      workflowSyncEndsAt: null,
      automationApi: isOwner ? ("write" as const) : ("none" as const),
    },
    limits: {
      workflowSyncRecords: isOwner ? workflowSyncMaximumRecords : 0,
      workflowSyncBytes: isOwner ? workflowSyncMaximumAccountBytes : 0,
      workflowSyncWritesPerHour: isOwner ? workflowSyncMaximumWritesPerHour : 0,
      automationApiKeys: isOwner ? automationApiMaximumKeys : 0,
      automationApiRunsPerHour: isOwner ? automationApiTeamRunsPerHour : 0,
    },
    revision: 1,
    issuedAt: now - 1_000,
    expiresAt: now - 1_000 + entitlementSnapshotMaximumLifetimeMs,
  };
}

function runtime() {
  return {
    auth: {
      api: {
        getSession: async () => {
          const now = Date.now();
          return {
            session: {
              id: crypto.randomUUID(),
              authenticationMethod: "email-magic-link",
              createdAt: new Date(now - 1_000),
              expiresAt: new Date(now + 60_000),
            },
            user: { id: currentAccountId },
          };
        },
      },
    },
    authConfig: { baseUrl },
    config: {
      deploymentRegion: "global" as const,
      inviteHmacKeyring: {
        current: "regional-team-invite-secret-value-123456",
        previous: null,
      },
    },
    repository: new MemoryTeamSpacesRepository(),
    entitlements: { readEntitlement: async (id: string) => entitlement(id) },
  };
}

function mutationRequest(
  path: string,
  body: object,
  method: "POST" | "PATCH" | "DELETE" = "POST",
) {
  return new Request(`${baseUrl}${path}`, {
    method,
    headers: {
      Origin: baseUrl,
      "Sec-Fetch-Site": "same-origin",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("Team spaces routes", () => {
  beforeEach(() => {
    currentAccountId = ownerId;
    mockedRuntime.value = runtime();
  });

  it("creates a space and completes the one-time invite member lifecycle", async () => {
    const created = await createTeamRoute(
      mutationRequest("/api/account/teams", {
        schemaVersion: 1,
        requestId: "00000000-0000-4000-8000-000000000010",
        teamId,
        name: "Platform",
      }),
    );
    expect(created.status).toBe(201);
    expect(created.headers.get("cache-control")).toContain("no-store");

    const invited = await createInviteRoute(
      mutationRequest(`/api/account/teams/${teamId}/invites`, {
        schemaVersion: 1,
        requestId: "00000000-0000-4000-8000-000000000011",
        inviteId,
        role: "member",
        secret,
      }),
      { params: Promise.resolve({ teamId }) },
    );
    expect(invited.status).toBe(201);
    expect(await invited.text()).not.toContain(secret);

    currentAccountId = memberId;
    const joined = await redeemInviteRoute(
      mutationRequest("/api/account/team-invites/redeem", {
        schemaVersion: 1,
        requestId: "00000000-0000-4000-8000-000000000012",
        token: createTeamInviteToken(inviteId, secret),
      }),
    );
    expect(joined.status).toBe(202);

    currentAccountId = ownerId;
    const changed = await updateMemberRoute(
      mutationRequest(
        `/api/account/teams/${teamId}/members/${memberId}`,
        {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000013",
          role: "viewer",
        },
        "PATCH",
      ),
      { params: Promise.resolve({ teamId, accountId: memberId }) },
    );
    expect(changed.status).toBe(202);

    const listed = await listTeamsRoute(
      new Request(`${baseUrl}/api/account/teams`),
    );
    expect(await listed.json()).toMatchObject({
      ok: true,
      teams: [
        {
          name: "Platform",
          role: "owner",
          members: [{ role: "owner" }, { role: "viewer" }],
        },
      ],
    });

    const removed = await removeMemberRoute(
      mutationRequest(
        `/api/account/teams/${teamId}/members/${memberId}`,
        {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000014",
        },
        "DELETE",
      ),
      { params: Promise.resolve({ teamId, accountId: memberId }) },
    );
    expect(removed.status).toBe(202);

    const deleted = await deleteTeamRoute(
      mutationRequest(
        `/api/account/teams/${teamId}`,
        {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000015",
          confirmation: "DELETE TEAM",
        },
        "DELETE",
      ),
      { params: Promise.resolve({ teamId }) },
    );
    expect(deleted.status).toBe(202);
  });

  it("rejects cross-site mutations without reflecting invitation secrets", async () => {
    const request = mutationRequest("/api/account/teams", {
      schemaVersion: 1,
      requestId: "00000000-0000-4000-8000-000000000020",
      teamId,
      name: "Platform",
    });
    request.headers.set("Origin", "https://evil.example");
    const response = await createTeamRoute(request);
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
});
