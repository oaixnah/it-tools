import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";

import {
  createPostgresTeamSpacesRepository,
  MemoryTeamSpacesRepository,
} from "./repository";

const ownerId = "00000000-0000-4000-8000-000000000001";
const adminId = "00000000-0000-4000-8000-000000000002";
const memberId = "00000000-0000-4000-8000-000000000003";
const teamId = "00000000-0000-4000-8000-000000000004";
const now = 10_000;

function mutation(
  actorAccountId: string,
  requestId: string,
  requestHash = "a".repeat(64),
) {
  return {
    actorAccountId,
    teamId,
    requestId,
    requestHashes: [requestHash],
    now,
  };
}

async function createTeam(repository: MemoryTeamSpacesRepository) {
  return repository.createTeam({
    ...mutation(ownerId, "00000000-0000-4000-8000-000000000010"),
    name: "Platform",
  });
}

describe("Team spaces repository", () => {
  it("creates a role-governed team and redeems a hashed one-time invite", async () => {
    const repository = new MemoryTeamSpacesRepository();
    await expect(createTeam(repository)).resolves.toBe("accepted");
    const inviteId = "00000000-0000-4000-8000-000000000011";
    const tokenHash = "b".repeat(64);
    await expect(
      repository.createInvite({
        ...mutation(ownerId, "00000000-0000-4000-8000-000000000012"),
        inviteId,
        tokenHashes: [tokenHash],
        role: "admin",
        expiresAt: now + 60_000,
      }),
    ).resolves.toBe("accepted");
    await expect(
      repository.inspectInvite({
        inviteId,
        tokenHashes: [tokenHash],
        accountId: adminId,
        now,
      }),
    ).resolves.toEqual({
      teamId,
      ownerAccountId: ownerId,
      tokenHash,
    });
    await expect(
      repository.redeemInvite({
        ...mutation(adminId, "00000000-0000-4000-8000-000000000013"),
        inviteId,
        tokenHash,
      }),
    ).resolves.toBe("accepted");
    await expect(repository.listSpaces(adminId, now)).resolves.toMatchObject([
      {
        id: teamId,
        role: "admin",
        members: [
          { accountId: ownerId, role: "owner" },
          { accountId: adminId, role: "admin", current: true },
        ],
      },
    ]);
    expect(JSON.stringify([...repository.invites.values()])).not.toContain(
      "raw-invite-token",
    );
    expect(repository.invites.get(inviteId)?.tokenHash).toBe(tokenHash);
  });

  it("prevents administrators from granting or controlling administrator access", async () => {
    const repository = new MemoryTeamSpacesRepository();
    await createTeam(repository);
    const adminInviteId = "00000000-0000-4000-8000-000000000014";
    await repository.createInvite({
      ...mutation(ownerId, "00000000-0000-4000-8000-000000000015"),
      inviteId: adminInviteId,
      tokenHashes: ["c".repeat(64)],
      role: "admin",
      expiresAt: now + 60_000,
    });
    await repository.redeemInvite({
      ...mutation(adminId, "00000000-0000-4000-8000-000000000016"),
      inviteId: adminInviteId,
      tokenHash: "c".repeat(64),
    });
    await expect(
      repository.createInvite({
        ...mutation(adminId, "00000000-0000-4000-8000-000000000017"),
        inviteId: "00000000-0000-4000-8000-000000000018",
        tokenHashes: ["d".repeat(64)],
        role: "admin",
        expiresAt: now + 60_000,
      }),
    ).resolves.toBe("forbidden");
    const memberInviteId = "00000000-0000-4000-8000-000000000019";
    await repository.createInvite({
      ...mutation(adminId, "00000000-0000-4000-8000-000000000020"),
      inviteId: memberInviteId,
      tokenHashes: ["e".repeat(64)],
      role: "member",
      expiresAt: now + 60_000,
    });
    await repository.redeemInvite({
      ...mutation(memberId, "00000000-0000-4000-8000-000000000021"),
      inviteId: memberInviteId,
      tokenHash: "e".repeat(64),
    });
    await expect(
      repository.updateMemberRole({
        ...mutation(adminId, "00000000-0000-4000-8000-000000000022"),
        targetAccountId: memberId,
        role: "admin",
      }),
    ).resolves.toBe("forbidden");
    await expect(
      repository.updateMemberRole({
        ...mutation(ownerId, "00000000-0000-4000-8000-000000000023"),
        targetAccountId: memberId,
        role: "viewer",
      }),
    ).resolves.toBe("accepted");
  });

  it("keeps destructive security exits idempotent", async () => {
    const repository = new MemoryTeamSpacesRepository();
    await createTeam(repository);
    const request = {
      ...mutation(ownerId, "00000000-0000-4000-8000-000000000024"),
    };
    await expect(repository.deleteTeam(request)).resolves.toBe("accepted");
    await expect(repository.deleteTeam(request)).resolves.toBe("replayed");
  });
});

function postgresPool(
  handler: (sql: string, values: unknown[] | undefined) => unknown,
) {
  const query = vi.fn(async (sql: string, values?: unknown[]) => {
    if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) {
      return { rowCount: null, rows: [] };
    }
    return handler(sql, values) as never;
  });
  const client = { query, release: vi.fn() };
  return {
    pool: { connect: vi.fn(async () => client) } as unknown as Pool,
    query,
  };
}

describe("PostgreSQL Team spaces repository", () => {
  it("locks the owner account and stores only mutation fingerprints", async () => {
    let operationValues: unknown[] = [];
    const { pool, query } = postgresPool((sql, values) => {
      if (
        sql.includes("pg_advisory_xact_lock") ||
        sql.includes("DELETE FROM team_") ||
        sql.includes("INSERT INTO team_space") ||
        sql.includes("INSERT INTO team_member") ||
        sql.includes("INSERT INTO team_audit_event")
      ) {
        return { rowCount: 1, rows: [{}] };
      }
      if (sql.includes("FROM team_operation")) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("FROM team_space WHERE id")) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("count(*)::integer")) {
        return { rowCount: 1, rows: [{ count: 0 }] };
      }
      if (sql.includes("INSERT INTO team_operation")) {
        operationValues = values ?? [];
        return { rowCount: 1, rows: [] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    await expect(
      createPostgresTeamSpacesRepository(pool).createTeam({
        ...mutation(ownerId, "00000000-0000-4000-8000-000000000025"),
        name: "Platform",
      }),
    ).resolves.toBe("accepted");
    expect(query.mock.calls[1]?.[1]).toEqual([ownerId]);
    expect(operationValues).toContain("a".repeat(64));
    expect(JSON.stringify(operationValues)).not.toContain("invite-secret");
  });

  it("locks the team before the invitation during redemption", async () => {
    const inviteId = "00000000-0000-4000-8000-000000000030";
    const tokenHash = "f".repeat(64);
    const { pool, query } = postgresPool((sql) => {
      if (
        sql.includes("DELETE FROM team_") ||
        sql.includes("UPDATE team_invite") ||
        sql.includes("INSERT INTO team_operation")
      ) {
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes("FROM team_operation")) {
        return { rowCount: 0, rows: [] };
      }
      if (sql === "SELECT team_id FROM team_invite WHERE id = $1") {
        return { rowCount: 1, rows: [{ team_id: teamId }] };
      }
      if (sql.includes("FROM team_space WHERE id = $1 FOR UPDATE")) {
        return { rowCount: 1, rows: [{ id: teamId }] };
      }
      if (sql.includes("FROM team_invite") && sql.includes("FOR UPDATE")) {
        return {
          rowCount: 1,
          rows: [
            {
              team_id: teamId,
              token_hash: tokenHash,
              role: "member",
              expires_at: new Date(now + 60_000),
              revoked_at: null,
              redeemed_at: null,
            },
          ],
        };
      }
      if (sql.includes("FROM team_member")) {
        return { rowCount: 1, rows: [{ role: "member" }] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    await expect(
      createPostgresTeamSpacesRepository(pool).redeemInvite({
        ...mutation(memberId, "00000000-0000-4000-8000-000000000031"),
        inviteId,
        tokenHash,
      }),
    ).resolves.toBe("accepted");
    const statements = query.mock.calls.map(([sql]) => String(sql));
    const teamLock = statements.findIndex((sql) =>
      sql.includes("FROM team_space WHERE id = $1 FOR UPDATE"),
    );
    const inviteLock = statements.findIndex(
      (sql) => sql.includes("FROM team_invite") && sql.includes("FOR UPDATE"),
    );
    expect(teamLock).toBeGreaterThan(-1);
    expect(inviteLock).toBeGreaterThan(teamLock);
  });
});
