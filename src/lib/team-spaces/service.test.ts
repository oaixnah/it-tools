import { describe, expect, it } from "vitest";

import type { AccountSessionSnapshot } from "@/lib/pro/account-session";
import {
  automationApiMaximumKeys,
  automationApiTeamRunsPerHour,
  entitlementSnapshotMaximumLifetimeMs,
  workflowSyncMaximumAccountBytes,
  workflowSyncMaximumRecords,
  workflowSyncMaximumWritesPerHour,
} from "@/lib/pro/contracts";
import { createTeamInviteToken } from "./contracts";
import { MemoryTeamSpacesRepository } from "./repository";
import {
  createTeamInvite,
  createTeamSpace,
  listTeamSpaces,
  redeemTeamInvite,
  removeTeamMember,
} from "./service";

const ownerId = "00000000-0000-4000-8000-000000000001";
const memberId = "00000000-0000-4000-8000-000000000002";
const teamId = "00000000-0000-4000-8000-000000000003";
const inviteId = "00000000-0000-4000-8000-000000000004";
const secret = "A".repeat(43);
const hmacSecret = "regional-team-invite-secret-value-123456";
const now = 1_000_000;

function session(accountId: string): AccountSessionSnapshot {
  return {
    schemaVersion: 1,
    sessionId:
      accountId === ownerId
        ? "00000000-0000-4000-8000-000000000011"
        : "00000000-0000-4000-8000-000000000012",
    accountId,
    authenticationMethod: "email-magic-link",
    createdAt: now - 1_000,
    lastVerifiedAt: now - 1_000,
    expiresAt: now + 60_000,
  };
}

function entitlement(accountId: string, plan: "free" | "team" = "team") {
  const active = plan === "team";
  return {
    schemaVersion: 3 as const,
    accountId,
    plan,
    billingState: active ? ("active" as const) : ("none" as const),
    features: active
      ? (["encrypted-workflow-sync", "automation-api"] as const)
      : [],
    access: {
      workflowSync: active ? ("write" as const) : ("none" as const),
      workflowSyncEndsAt: null,
      automationApi: active ? ("write" as const) : ("none" as const),
    },
    limits: {
      workflowSyncRecords: active ? workflowSyncMaximumRecords : 0,
      workflowSyncBytes: active ? workflowSyncMaximumAccountBytes : 0,
      workflowSyncWritesPerHour: active ? workflowSyncMaximumWritesPerHour : 0,
      automationApiKeys: active ? automationApiMaximumKeys : 0,
      automationApiRunsPerHour: active ? automationApiTeamRunsPerHour : 0,
    },
    revision: 1,
    issuedAt: now - 1_000,
    expiresAt: now - 1_000 + entitlementSnapshotMaximumLifetimeMs,
  };
}

function entitlements(ownerPlan: "free" | "team" = "team") {
  return {
    readEntitlement: async (accountId: string) =>
      entitlement(accountId, accountId === ownerId ? ownerPlan : "free"),
  };
}

describe("Team spaces service", () => {
  it("creates a Team space and never returns invitation secret material", async () => {
    const repository = new MemoryTeamSpacesRepository();
    await expect(
      createTeamSpace({
        session: session(ownerId),
        request: {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000020",
          teamId,
          name: "Platform",
        },
        repository,
        entitlements: entitlements(),
        hmacSecret,
        now,
      }),
    ).resolves.toMatchObject({ ok: true, teamId });
    const created = await createTeamInvite({
      session: session(ownerId),
      teamId,
      request: {
        schemaVersion: 1,
        requestId: "00000000-0000-4000-8000-000000000021",
        inviteId,
        role: "member",
        secret,
      },
      repository,
      entitlements: entitlements(),
      hmacSecret,
      now,
    });
    expect(created).toMatchObject({ ok: true, inviteId });
    expect(JSON.stringify(created)).not.toContain(secret);
    const listed = await listTeamSpaces({
      session: session(ownerId),
      repository,
      entitlements: entitlements(),
      now,
    });
    expect(JSON.stringify(listed)).not.toContain(secret);
    expect(listed).toMatchObject({
      ok: true,
      canCreate: true,
      teams: [{ id: teamId, role: "owner", access: "write" }],
    });
  });

  it("redeems a same-region one-time invite for a free member account", async () => {
    const repository = new MemoryTeamSpacesRepository();
    await createTeamSpace({
      session: session(ownerId),
      request: {
        schemaVersion: 1,
        requestId: "00000000-0000-4000-8000-000000000022",
        teamId,
        name: "Platform",
      },
      repository,
      entitlements: entitlements(),
      hmacSecret,
      now,
    });
    await createTeamInvite({
      session: session(ownerId),
      teamId,
      request: {
        schemaVersion: 1,
        requestId: "00000000-0000-4000-8000-000000000023",
        inviteId,
        role: "viewer",
        secret,
      },
      repository,
      entitlements: entitlements(),
      hmacSecret,
      now,
    });
    await expect(
      redeemTeamInvite({
        session: session(memberId),
        request: {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000024",
          token: createTeamInviteToken(inviteId, secret)!,
        },
        repository,
        entitlements: entitlements(),
        hmacSecret,
        now,
      }),
    ).resolves.toMatchObject({ ok: true, teamId });
    await expect(
      listTeamSpaces({
        session: session(memberId),
        repository,
        entitlements: entitlements(),
        now,
      }),
    ).resolves.toMatchObject({
      ok: true,
      canCreate: false,
      teams: [{ id: teamId, role: "viewer", invites: [] }],
    });
  });

  it("blocks new collaboration without Team write access but preserves removal", async () => {
    const repository = new MemoryTeamSpacesRepository();
    await createTeamSpace({
      session: session(ownerId),
      request: {
        schemaVersion: 1,
        requestId: "00000000-0000-4000-8000-000000000025",
        teamId,
        name: "Platform",
      },
      repository,
      entitlements: entitlements(),
      hmacSecret,
      now,
    });
    repository.members.get(teamId)!.set(memberId, {
      accountId: memberId,
      role: "member",
      joinedAt: now,
      current: false,
    });
    await expect(
      createTeamInvite({
        session: session(ownerId),
        teamId,
        request: {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000026",
          inviteId,
          role: "member",
          secret,
        },
        repository,
        entitlements: entitlements("free"),
        hmacSecret,
        now,
      }),
    ).resolves.toMatchObject({ ok: false, error: "ENTITLEMENT_REQUIRED" });
    await expect(
      removeTeamMember({
        session: session(ownerId),
        teamId,
        targetAccountId: memberId,
        request: {
          schemaVersion: 1,
          requestId: "00000000-0000-4000-8000-000000000027",
        },
        repository,
        entitlements: entitlements("free"),
        hmacSecret,
        now,
      }),
    ).resolves.toMatchObject({ ok: true });
  });
});
