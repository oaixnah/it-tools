import type { Pool, PoolClient } from "pg";

import {
  teamAuditRetentionMs,
  teamMaximumMembers,
  teamMaximumOwnedSpaces,
  teamMaximumPendingInvites,
  teamOperationRetentionMs,
  type TeamAuditSnapshot,
  type TeamInviteRole,
  type TeamInviteSnapshot,
  type TeamMemberSnapshot,
  type TeamRole,
} from "./contracts";

export type TeamMutationStatus =
  | "accepted"
  | "replayed"
  | "conflict"
  | "not_found"
  | "forbidden"
  | "quota_exceeded"
  | "expired";

export interface TeamRepositorySpace {
  id: string;
  ownerAccountId: string;
  name: string;
  createdAt: number;
  role: TeamRole;
  members: TeamMemberSnapshot[];
  invites: TeamInviteSnapshot[];
  audit: TeamAuditSnapshot[];
}

export interface TeamAuthorization {
  teamId: string;
  ownerAccountId: string;
  actorRole: TeamRole;
  targetRole?: TeamRole;
}

type MutationInput = {
  actorAccountId: string;
  teamId: string;
  requestId: string;
  requestHashes: readonly string[];
  now: number;
};

export interface TeamSpacesRepository {
  listSpaces(accountId: string, now: number): Promise<TeamRepositorySpace[]>;
  readAuthorization(
    teamId: string,
    actorAccountId: string,
    targetAccountId?: string,
  ): Promise<TeamAuthorization | null>;
  inspectInvite(input: {
    inviteId: string;
    tokenHashes: readonly string[];
    accountId: string;
    now: number;
  }): Promise<{
    teamId: string;
    ownerAccountId: string;
    tokenHash: string;
  } | null>;
  createTeam(
    input: MutationInput & { name: string },
  ): Promise<TeamMutationStatus>;
  createInvite(
    input: MutationInput & {
      inviteId: string;
      tokenHashes: readonly string[];
      role: TeamInviteRole;
      expiresAt: number;
    },
  ): Promise<TeamMutationStatus>;
  redeemInvite(
    input: MutationInput & {
      inviteId: string;
      tokenHash: string;
    },
  ): Promise<TeamMutationStatus>;
  revokeInvite(
    input: MutationInput & { inviteId: string },
  ): Promise<TeamMutationStatus>;
  updateMemberRole(
    input: MutationInput & {
      targetAccountId: string;
      role: TeamInviteRole;
    },
  ): Promise<TeamMutationStatus>;
  removeMember(
    input: MutationInput & { targetAccountId: string },
  ): Promise<TeamMutationStatus>;
  deleteTeam(input: MutationInput): Promise<TeamMutationStatus>;
}

type StoredTeam = {
  id: string;
  ownerAccountId: string;
  name: string;
  createdAt: number;
  updatedAt: number;
};

type StoredInvite = TeamInviteSnapshot & {
  teamId: string;
  tokenHash: string;
  createdByAccountId: string;
  revokedAt: number | null;
  redeemedAt: number | null;
  redeemedByAccountId: string | null;
};

type OperationKind =
  | "create-team"
  | "create-invite"
  | "redeem-invite"
  | "revoke-invite"
  | "change-role"
  | "remove-member"
  | "delete-team";

function canInvite(actorRole: TeamRole, role: TeamInviteRole) {
  return actorRole === "owner" || (actorRole === "admin" && role !== "admin");
}

function canChangeRole(
  actorRole: TeamRole,
  targetRole: TeamRole,
  nextRole: TeamInviteRole,
) {
  return actorRole === "owner"
    ? targetRole !== "owner"
    : actorRole === "admin" &&
        (targetRole === "member" || targetRole === "viewer") &&
        nextRole !== "admin";
}

function canRemove(
  actorAccountId: string,
  actorRole: TeamRole,
  targetAccountId: string,
  targetRole: TeamRole,
) {
  if (actorAccountId === targetAccountId) return targetRole !== "owner";
  if (actorRole === "owner") return targetRole !== "owner";
  return (
    actorRole === "admin" &&
    (targetRole === "member" || targetRole === "viewer")
  );
}

export class MemoryTeamSpacesRepository implements TeamSpacesRepository {
  readonly teams = new Map<string, StoredTeam>();
  readonly members = new Map<string, Map<string, TeamMemberSnapshot>>();
  readonly invites = new Map<string, StoredInvite>();
  readonly operations = new Map<
    string,
    {
      actorAccountId: string;
      teamId: string;
      kind: OperationKind;
      requestHash: string;
      createdAt: number;
    }
  >();
  readonly audit = new Map<string, TeamAuditSnapshot[]>();
  private auditSequence = 0;

  private cleanup(now: number) {
    for (const [requestId, operation] of this.operations) {
      if (operation.createdAt <= now - teamOperationRetentionMs) {
        this.operations.delete(requestId);
      }
    }
    for (const [teamId, events] of this.audit) {
      this.audit.set(
        teamId,
        events.filter((event) => event.occurredAt > now - teamAuditRetentionMs),
      );
    }
  }

  private replay(
    input: MutationInput,
    kind: OperationKind,
  ): TeamMutationStatus | null {
    const operation = this.operations.get(input.requestId);
    if (!operation) return null;
    return operation.actorAccountId === input.actorAccountId &&
      operation.teamId === input.teamId &&
      operation.kind === kind &&
      input.requestHashes.includes(operation.requestHash)
      ? "replayed"
      : "conflict";
  }

  private accept(input: MutationInput, kind: OperationKind) {
    this.operations.set(input.requestId, {
      actorAccountId: input.actorAccountId,
      teamId: input.teamId,
      kind,
      requestHash: input.requestHashes[0]!,
      createdAt: input.now,
    });
  }

  private record(teamId: string, input: Omit<TeamAuditSnapshot, "id">) {
    this.auditSequence += 1;
    const events = this.audit.get(teamId) ?? [];
    events.unshift({ id: String(this.auditSequence), ...input });
    this.audit.set(teamId, events.slice(0, 20));
  }

  async listSpaces(accountId: string, now: number) {
    this.cleanup(now);
    return [...this.teams.values()]
      .flatMap((team) => {
        const membership = this.members.get(team.id)?.get(accountId);
        if (!membership) return [];
        const members = [...(this.members.get(team.id)?.values() ?? [])]
          .map((member) => ({
            ...member,
            current: member.accountId === accountId,
          }))
          .sort(
            (left, right) =>
              Number(right.role === "owner") - Number(left.role === "owner") ||
              left.joinedAt - right.joinedAt ||
              left.accountId.localeCompare(right.accountId),
          );
        const invites = [...this.invites.values()]
          .filter(
            (invite) =>
              invite.teamId === team.id &&
              invite.revokedAt === null &&
              invite.redeemedAt === null &&
              invite.expiresAt > now,
          )
          .map(({ id, role, createdAt, expiresAt }) => ({
            id,
            role,
            createdAt,
            expiresAt,
          }));
        return [
          {
            id: team.id,
            ownerAccountId: team.ownerAccountId,
            name: team.name,
            createdAt: team.createdAt,
            role: membership.role,
            members,
            invites,
            audit: [...(this.audit.get(team.id) ?? [])],
          },
        ];
      })
      .sort((left, right) => right.createdAt - left.createdAt);
  }

  async readAuthorization(
    teamId: string,
    actorAccountId: string,
    targetAccountId?: string,
  ) {
    const team = this.teams.get(teamId);
    const actor = this.members.get(teamId)?.get(actorAccountId);
    if (!team || !actor) return null;
    const target = targetAccountId
      ? this.members.get(teamId)?.get(targetAccountId)
      : undefined;
    return {
      teamId,
      ownerAccountId: team.ownerAccountId,
      actorRole: actor.role,
      ...(target ? { targetRole: target.role } : {}),
    };
  }

  async inspectInvite(input: {
    inviteId: string;
    tokenHashes: readonly string[];
    accountId: string;
    now: number;
  }) {
    const invite = this.invites.get(input.inviteId);
    if (
      !invite ||
      !input.tokenHashes.includes(invite.tokenHash) ||
      invite.revokedAt !== null ||
      (invite.redeemedAt !== null &&
        invite.redeemedByAccountId !== input.accountId) ||
      invite.expiresAt <= input.now
    ) {
      return null;
    }
    const team = this.teams.get(invite.teamId);
    return team
      ? {
          teamId: team.id,
          ownerAccountId: team.ownerAccountId,
          tokenHash: invite.tokenHash,
        }
      : null;
  }

  async createTeam(input: MutationInput & { name: string }) {
    this.cleanup(input.now);
    const replay = this.replay(input, "create-team");
    if (replay) return replay;
    const existing = this.teams.get(input.teamId);
    if (existing) {
      return existing.ownerAccountId === input.actorAccountId &&
        existing.name === input.name
        ? "replayed"
        : "conflict";
    }
    const ownedCount = [...this.teams.values()].filter(
      (team) => team.ownerAccountId === input.actorAccountId,
    ).length;
    if (ownedCount >= teamMaximumOwnedSpaces) return "quota_exceeded";
    this.teams.set(input.teamId, {
      id: input.teamId,
      ownerAccountId: input.actorAccountId,
      name: input.name,
      createdAt: input.now,
      updatedAt: input.now,
    });
    this.members.set(
      input.teamId,
      new Map([
        [
          input.actorAccountId,
          {
            accountId: input.actorAccountId,
            role: "owner",
            joinedAt: input.now,
            current: true,
          },
        ],
      ]),
    );
    this.accept(input, "create-team");
    this.record(input.teamId, {
      kind: "team-created",
      actorAccountId: input.actorAccountId,
      targetAccountId: null,
      role: "owner",
      occurredAt: input.now,
    });
    return "accepted";
  }

  async createInvite(
    input: MutationInput & {
      inviteId: string;
      tokenHashes: readonly string[];
      role: TeamInviteRole;
      expiresAt: number;
    },
  ) {
    this.cleanup(input.now);
    const replay = this.replay(input, "create-invite");
    if (replay) return replay;
    const actor = this.members.get(input.teamId)?.get(input.actorAccountId);
    if (!actor) return "not_found";
    if (!canInvite(actor.role, input.role)) return "forbidden";
    const existing = this.invites.get(input.inviteId);
    if (existing) {
      return existing.teamId === input.teamId &&
        input.tokenHashes.includes(existing.tokenHash) &&
        existing.role === input.role
        ? "replayed"
        : "conflict";
    }
    const pendingCount = [...this.invites.values()].filter(
      (invite) =>
        invite.teamId === input.teamId &&
        invite.revokedAt === null &&
        invite.redeemedAt === null &&
        invite.expiresAt > input.now,
    ).length;
    if (pendingCount >= teamMaximumPendingInvites) return "quota_exceeded";
    this.invites.set(input.inviteId, {
      id: input.inviteId,
      teamId: input.teamId,
      tokenHash: input.tokenHashes[0]!,
      role: input.role,
      createdByAccountId: input.actorAccountId,
      createdAt: input.now,
      expiresAt: input.expiresAt,
      revokedAt: null,
      redeemedAt: null,
      redeemedByAccountId: null,
    });
    this.accept(input, "create-invite");
    this.record(input.teamId, {
      kind: "invite-created",
      actorAccountId: input.actorAccountId,
      targetAccountId: null,
      role: input.role,
      occurredAt: input.now,
    });
    return "accepted";
  }

  async redeemInvite(
    input: MutationInput & { inviteId: string; tokenHash: string },
  ) {
    this.cleanup(input.now);
    const replay = this.replay(input, "redeem-invite");
    if (replay) return replay;
    const invite = this.invites.get(input.inviteId);
    if (!invite || invite.teamId !== input.teamId) return "not_found";
    if (invite.tokenHash !== input.tokenHash) return "not_found";
    if (
      invite.revokedAt !== null ||
      invite.redeemedAt !== null ||
      invite.expiresAt <= input.now
    ) {
      return "expired";
    }
    const members = this.members.get(input.teamId);
    if (!members) return "not_found";
    if (!members.has(input.actorAccountId)) {
      if (members.size >= teamMaximumMembers) return "quota_exceeded";
      members.set(input.actorAccountId, {
        accountId: input.actorAccountId,
        role: invite.role,
        joinedAt: input.now,
        current: true,
      });
      this.record(input.teamId, {
        kind: "member-joined",
        actorAccountId: input.actorAccountId,
        targetAccountId: input.actorAccountId,
        role: invite.role,
        occurredAt: input.now,
      });
    }
    invite.redeemedAt = input.now;
    invite.redeemedByAccountId = input.actorAccountId;
    this.accept(input, "redeem-invite");
    return "accepted";
  }

  async revokeInvite(input: MutationInput & { inviteId: string }) {
    this.cleanup(input.now);
    const replay = this.replay(input, "revoke-invite");
    if (replay) return replay;
    const actor = this.members.get(input.teamId)?.get(input.actorAccountId);
    const invite = this.invites.get(input.inviteId);
    if (!actor || !invite || invite.teamId !== input.teamId) return "not_found";
    if (!canInvite(actor.role, invite.role)) return "forbidden";
    if (invite.revokedAt !== null || invite.redeemedAt !== null) {
      return "replayed";
    }
    invite.revokedAt = input.now;
    this.accept(input, "revoke-invite");
    this.record(input.teamId, {
      kind: "invite-revoked",
      actorAccountId: input.actorAccountId,
      targetAccountId: null,
      role: invite.role,
      occurredAt: input.now,
    });
    return "accepted";
  }

  async updateMemberRole(
    input: MutationInput & {
      targetAccountId: string;
      role: TeamInviteRole;
    },
  ) {
    this.cleanup(input.now);
    const replay = this.replay(input, "change-role");
    if (replay) return replay;
    const members = this.members.get(input.teamId);
    const actor = members?.get(input.actorAccountId);
    const target = members?.get(input.targetAccountId);
    if (!actor || !target) return "not_found";
    if (!canChangeRole(actor.role, target.role, input.role)) return "forbidden";
    target.role = input.role;
    this.accept(input, "change-role");
    this.record(input.teamId, {
      kind: "member-role-changed",
      actorAccountId: input.actorAccountId,
      targetAccountId: input.targetAccountId,
      role: input.role,
      occurredAt: input.now,
    });
    return "accepted";
  }

  async removeMember(input: MutationInput & { targetAccountId: string }) {
    this.cleanup(input.now);
    const replay = this.replay(input, "remove-member");
    if (replay) return replay;
    const members = this.members.get(input.teamId);
    const actor = members?.get(input.actorAccountId);
    const target = members?.get(input.targetAccountId);
    if (!actor || !target) return "not_found";
    if (
      !canRemove(
        input.actorAccountId,
        actor.role,
        input.targetAccountId,
        target.role,
      )
    ) {
      return "forbidden";
    }
    members!.delete(input.targetAccountId);
    this.accept(input, "remove-member");
    this.record(input.teamId, {
      kind: "member-removed",
      actorAccountId: input.actorAccountId,
      targetAccountId: input.targetAccountId,
      role: target.role,
      occurredAt: input.now,
    });
    return "accepted";
  }

  async deleteTeam(input: MutationInput) {
    this.cleanup(input.now);
    const replay = this.replay(input, "delete-team");
    if (replay) return replay;
    const actor = this.members.get(input.teamId)?.get(input.actorAccountId);
    if (!actor) return "not_found";
    if (actor.role !== "owner") return "forbidden";
    this.accept(input, "delete-team");
    this.teams.delete(input.teamId);
    this.members.delete(input.teamId);
    this.audit.delete(input.teamId);
    for (const [inviteId, invite] of this.invites) {
      if (invite.teamId === input.teamId) this.invites.delete(inviteId);
    }
    return "accepted";
  }
}

async function transaction<T>(
  pool: Pool,
  run: (client: PoolClient) => Promise<T>,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function cleanup(client: PoolClient, now: number) {
  await client.query("DELETE FROM team_operation WHERE created_at <= $1", [
    new Date(now - teamOperationRetentionMs),
  ]);
  await client.query("DELETE FROM team_audit_event WHERE occurred_at <= $1", [
    new Date(now - teamAuditRetentionMs),
  ]);
}

async function replay(
  client: PoolClient,
  input: MutationInput,
  kind: OperationKind,
) {
  const result = await client.query(
    `SELECT actor_account_id, team_id, kind, request_hash
       FROM team_operation
      WHERE request_id = $1`,
    [input.requestId],
  );
  if (!result.rowCount) return null;
  const row = result.rows[0];
  return row.actor_account_id === input.actorAccountId &&
    row.team_id === input.teamId &&
    row.kind === kind &&
    input.requestHashes.includes(row.request_hash)
    ? ("replayed" as const)
    : ("conflict" as const);
}

async function accept(
  client: PoolClient,
  input: MutationInput,
  kind: OperationKind,
) {
  await client.query(
    `INSERT INTO team_operation (
       request_id, actor_account_id, team_id, kind, request_hash, created_at
     ) VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      input.requestId,
      input.actorAccountId,
      input.teamId,
      kind,
      input.requestHashes[0],
      new Date(input.now),
    ],
  );
}

async function audit(
  client: PoolClient,
  input: {
    teamId: string;
    kind: TeamAuditSnapshot["kind"];
    actorAccountId: string;
    targetAccountId?: string | null;
    role?: TeamRole | null;
    now: number;
  },
) {
  await client.query(
    `INSERT INTO team_audit_event (
       team_id, kind, actor_account_id, target_account_id, role, occurred_at
     ) VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      input.teamId,
      input.kind,
      input.actorAccountId,
      input.targetAccountId ?? null,
      input.role ?? null,
      new Date(input.now),
    ],
  );
}

function memberRow(row: Record<string, unknown>, currentAccountId: string) {
  return {
    accountId: String(row.account_id),
    role: String(row.role) as TeamRole,
    joinedAt: new Date(row.joined_at as string | Date).getTime(),
    current: String(row.account_id) === currentAccountId,
  };
}

function inviteRow(row: Record<string, unknown>): TeamInviteSnapshot {
  return {
    id: String(row.id),
    role: String(row.role) as TeamInviteRole,
    createdAt: new Date(row.created_at as string | Date).getTime(),
    expiresAt: new Date(row.expires_at as string | Date).getTime(),
  };
}

function auditRow(row: Record<string, unknown>): TeamAuditSnapshot {
  return {
    id: String(row.id),
    kind: String(row.kind) as TeamAuditSnapshot["kind"],
    actorAccountId: row.actor_account_id ? String(row.actor_account_id) : null,
    targetAccountId: row.target_account_id
      ? String(row.target_account_id)
      : null,
    role: row.role ? (String(row.role) as TeamRole) : null,
    occurredAt: new Date(row.occurred_at as string | Date).getTime(),
  };
}

async function lockTeam(
  client: PoolClient,
  teamId: string,
  actorAccountId: string,
  targetAccountId?: string,
) {
  const result = await client.query(
    `SELECT s.owner_account_id, actor.role AS actor_role,
            target.role AS target_role
       FROM team_space s
       JOIN team_member actor
         ON actor.team_id = s.id AND actor.account_id = $2
       LEFT JOIN team_member target
         ON target.team_id = s.id AND target.account_id = $3
      WHERE s.id = $1
      FOR UPDATE OF s`,
    [teamId, actorAccountId, targetAccountId ?? null],
  );
  if (!result.rowCount) return null;
  const row = result.rows[0];
  return {
    ownerAccountId: String(row.owner_account_id),
    actorRole: String(row.actor_role) as TeamRole,
    targetRole: row.target_role
      ? (String(row.target_role) as TeamRole)
      : undefined,
  };
}

export function createPostgresTeamSpacesRepository(
  pool: Pool,
): TeamSpacesRepository {
  return {
    async listSpaces(accountId, now) {
      const spaces = await pool.query(
        `SELECT s.id, s.owner_account_id, s.name, s.created_at, m.role
           FROM team_space s
           JOIN team_member m ON m.team_id = s.id
          WHERE m.account_id = $1
          ORDER BY s.created_at DESC, s.id
          LIMIT 50`,
        [accountId],
      );
      const teamIds = spaces.rows.map((row) => String(row.id));
      if (teamIds.length === 0) return [];
      const [members, invites, events] = await Promise.all([
        pool.query(
          `SELECT team_id, account_id, role, joined_at
             FROM team_member
            WHERE team_id = ANY($1::uuid[])
            ORDER BY joined_at, account_id`,
          [teamIds],
        ),
        pool.query(
          `SELECT id, team_id, role, created_at, expires_at
             FROM team_invite
            WHERE team_id = ANY($1::uuid[])
              AND revoked_at IS NULL
              AND redeemed_at IS NULL
              AND expires_at > $2
            ORDER BY created_at DESC`,
          [teamIds, new Date(now)],
        ),
        pool.query(
          `SELECT event.*
             FROM unnest($1::uuid[]) AS selected(team_id)
             CROSS JOIN LATERAL (
               SELECT id, team_id, kind, actor_account_id,
                      target_account_id, role, occurred_at
                 FROM team_audit_event
                WHERE team_id = selected.team_id
                  AND occurred_at > $2
                ORDER BY occurred_at DESC, id DESC
                LIMIT 20
             ) event`,
          [teamIds, new Date(now - teamAuditRetentionMs)],
        ),
      ]);
      return spaces.rows.map((space) => ({
        id: String(space.id),
        ownerAccountId: String(space.owner_account_id),
        name: String(space.name),
        createdAt: new Date(space.created_at as string | Date).getTime(),
        role: String(space.role) as TeamRole,
        members: members.rows
          .filter((row) => String(row.team_id) === String(space.id))
          .map((row) => memberRow(row, accountId)),
        invites: invites.rows
          .filter((row) => String(row.team_id) === String(space.id))
          .map(inviteRow),
        audit: events.rows
          .filter((row) => String(row.team_id) === String(space.id))
          .map(auditRow),
      }));
    },

    async readAuthorization(teamId, actorAccountId, targetAccountId) {
      const result = await pool.query(
        `SELECT s.owner_account_id, actor.role AS actor_role,
                target.role AS target_role
           FROM team_space s
           JOIN team_member actor
             ON actor.team_id = s.id AND actor.account_id = $2
           LEFT JOIN team_member target
             ON target.team_id = s.id AND target.account_id = $3
          WHERE s.id = $1`,
        [teamId, actorAccountId, targetAccountId ?? null],
      );
      if (!result.rowCount) return null;
      const row = result.rows[0];
      return {
        teamId,
        ownerAccountId: String(row.owner_account_id),
        actorRole: String(row.actor_role) as TeamRole,
        ...(row.target_role
          ? { targetRole: String(row.target_role) as TeamRole }
          : {}),
      };
    },

    async inspectInvite(input) {
      const result = await pool.query(
        `SELECT i.team_id, i.token_hash, s.owner_account_id
           FROM team_invite i
           JOIN team_space s ON s.id = i.team_id
          WHERE i.id = $1
            AND i.token_hash = ANY($2::text[])
            AND i.revoked_at IS NULL
            AND (i.redeemed_at IS NULL OR i.redeemed_by_account_id = $3)
            AND i.expires_at > $4`,
        [
          input.inviteId,
          input.tokenHashes,
          input.accountId,
          new Date(input.now),
        ],
      );
      return result.rowCount
        ? {
            teamId: String(result.rows[0].team_id),
            ownerAccountId: String(result.rows[0].owner_account_id),
            tokenHash: String(result.rows[0].token_hash),
          }
        : null;
    },

    async createTeam(input) {
      return transaction(pool, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [input.actorAccountId],
        );
        await cleanup(client, input.now);
        const repeated = await replay(client, input, "create-team");
        if (repeated) return repeated;
        const existing = await client.query(
          "SELECT owner_account_id, name FROM team_space WHERE id = $1",
          [input.teamId],
        );
        if (existing.rowCount) {
          return existing.rows[0].owner_account_id === input.actorAccountId &&
            existing.rows[0].name === input.name
            ? "replayed"
            : "conflict";
        }
        const count = await client.query(
          "SELECT count(*)::integer AS count FROM team_space WHERE owner_account_id = $1",
          [input.actorAccountId],
        );
        if (Number(count.rows[0]?.count ?? 0) >= teamMaximumOwnedSpaces) {
          return "quota_exceeded";
        }
        await client.query(
          `INSERT INTO team_space (
             id, owner_account_id, name, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, $4)`,
          [input.teamId, input.actorAccountId, input.name, new Date(input.now)],
        );
        await client.query(
          `INSERT INTO team_member (team_id, account_id, role, joined_at)
           VALUES ($1, $2, 'owner', $3)`,
          [input.teamId, input.actorAccountId, new Date(input.now)],
        );
        await accept(client, input, "create-team");
        await audit(client, {
          teamId: input.teamId,
          kind: "team-created",
          actorAccountId: input.actorAccountId,
          role: "owner",
          now: input.now,
        });
        return "accepted";
      });
    },

    async createInvite(input) {
      return transaction(pool, async (client) => {
        await cleanup(client, input.now);
        const repeated = await replay(client, input, "create-invite");
        if (repeated) return repeated;
        const state = await lockTeam(
          client,
          input.teamId,
          input.actorAccountId,
        );
        if (!state) return "not_found";
        if (!canInvite(state.actorRole, input.role)) return "forbidden";
        const existing = await client.query(
          "SELECT team_id, token_hash, role FROM team_invite WHERE id = $1",
          [input.inviteId],
        );
        if (existing.rowCount) {
          return existing.rows[0].team_id === input.teamId &&
            input.tokenHashes.includes(existing.rows[0].token_hash) &&
            existing.rows[0].role === input.role
            ? "replayed"
            : "conflict";
        }
        const count = await client.query(
          `SELECT count(*)::integer AS count
             FROM team_invite
            WHERE team_id = $1
              AND revoked_at IS NULL
              AND redeemed_at IS NULL
              AND expires_at > $2`,
          [input.teamId, new Date(input.now)],
        );
        if (Number(count.rows[0]?.count ?? 0) >= teamMaximumPendingInvites) {
          return "quota_exceeded";
        }
        await client.query(
          `INSERT INTO team_invite (
             id, team_id, token_hash, role, created_by_account_id,
             created_at, expires_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            input.inviteId,
            input.teamId,
            input.tokenHashes[0],
            input.role,
            input.actorAccountId,
            new Date(input.now),
            new Date(input.expiresAt),
          ],
        );
        await accept(client, input, "create-invite");
        await audit(client, {
          teamId: input.teamId,
          kind: "invite-created",
          actorAccountId: input.actorAccountId,
          role: input.role,
          now: input.now,
        });
        return "accepted";
      });
    },

    async redeemInvite(input) {
      return transaction(pool, async (client) => {
        await cleanup(client, input.now);
        const repeated = await replay(client, input, "redeem-invite");
        if (repeated) return repeated;
        const candidate = await client.query(
          "SELECT team_id FROM team_invite WHERE id = $1",
          [input.inviteId],
        );
        if (!candidate.rowCount || candidate.rows[0].team_id !== input.teamId) {
          return "not_found";
        }
        const team = await client.query(
          "SELECT id FROM team_space WHERE id = $1 FOR UPDATE",
          [input.teamId],
        );
        if (!team.rowCount) return "not_found";
        const invite = await client.query(
          `SELECT team_id, token_hash, role, expires_at,
                  revoked_at, redeemed_at
             FROM team_invite
            WHERE id = $1
            FOR UPDATE`,
          [input.inviteId],
        );
        if (!invite.rowCount || invite.rows[0].team_id !== input.teamId) {
          return "not_found";
        }
        const row = invite.rows[0];
        if (row.token_hash !== input.tokenHash) return "not_found";
        if (
          row.revoked_at ||
          row.redeemed_at ||
          new Date(row.expires_at).getTime() <= input.now
        ) {
          return "expired";
        }
        const existing = await client.query(
          `SELECT role FROM team_member
            WHERE team_id = $1 AND account_id = $2`,
          [input.teamId, input.actorAccountId],
        );
        if (!existing.rowCount) {
          const count = await client.query(
            "SELECT count(*)::integer AS count FROM team_member WHERE team_id = $1",
            [input.teamId],
          );
          if (Number(count.rows[0]?.count ?? 0) >= teamMaximumMembers) {
            return "quota_exceeded";
          }
          await client.query(
            `INSERT INTO team_member (team_id, account_id, role, joined_at)
             VALUES ($1, $2, $3, $4)`,
            [input.teamId, input.actorAccountId, row.role, new Date(input.now)],
          );
          await audit(client, {
            teamId: input.teamId,
            kind: "member-joined",
            actorAccountId: input.actorAccountId,
            targetAccountId: input.actorAccountId,
            role: row.role,
            now: input.now,
          });
        }
        await client.query(
          `UPDATE team_invite
              SET redeemed_at = $2, redeemed_by_account_id = $3
            WHERE id = $1`,
          [input.inviteId, new Date(input.now), input.actorAccountId],
        );
        await accept(client, input, "redeem-invite");
        return "accepted";
      });
    },

    async revokeInvite(input) {
      return transaction(pool, async (client) => {
        await cleanup(client, input.now);
        const repeated = await replay(client, input, "revoke-invite");
        if (repeated) return repeated;
        const state = await lockTeam(
          client,
          input.teamId,
          input.actorAccountId,
        );
        if (!state) return "not_found";
        const invite = await client.query(
          `SELECT role, revoked_at, redeemed_at
             FROM team_invite
            WHERE id = $1 AND team_id = $2
            FOR UPDATE`,
          [input.inviteId, input.teamId],
        );
        if (!invite.rowCount) return "not_found";
        const row = invite.rows[0];
        if (!canInvite(state.actorRole, row.role)) return "forbidden";
        if (row.revoked_at || row.redeemed_at) return "replayed";
        await client.query(
          "UPDATE team_invite SET revoked_at = $2 WHERE id = $1",
          [input.inviteId, new Date(input.now)],
        );
        await accept(client, input, "revoke-invite");
        await audit(client, {
          teamId: input.teamId,
          kind: "invite-revoked",
          actorAccountId: input.actorAccountId,
          role: row.role,
          now: input.now,
        });
        return "accepted";
      });
    },

    async updateMemberRole(input) {
      return transaction(pool, async (client) => {
        await cleanup(client, input.now);
        const repeated = await replay(client, input, "change-role");
        if (repeated) return repeated;
        const state = await lockTeam(
          client,
          input.teamId,
          input.actorAccountId,
          input.targetAccountId,
        );
        if (!state || !state.targetRole) return "not_found";
        if (!canChangeRole(state.actorRole, state.targetRole, input.role)) {
          return "forbidden";
        }
        await client.query(
          `UPDATE team_member SET role = $3
            WHERE team_id = $1 AND account_id = $2`,
          [input.teamId, input.targetAccountId, input.role],
        );
        await accept(client, input, "change-role");
        await audit(client, {
          teamId: input.teamId,
          kind: "member-role-changed",
          actorAccountId: input.actorAccountId,
          targetAccountId: input.targetAccountId,
          role: input.role,
          now: input.now,
        });
        return "accepted";
      });
    },

    async removeMember(input) {
      return transaction(pool, async (client) => {
        await cleanup(client, input.now);
        const repeated = await replay(client, input, "remove-member");
        if (repeated) return repeated;
        const state = await lockTeam(
          client,
          input.teamId,
          input.actorAccountId,
          input.targetAccountId,
        );
        if (!state || !state.targetRole) return "not_found";
        if (
          !canRemove(
            input.actorAccountId,
            state.actorRole,
            input.targetAccountId,
            state.targetRole,
          )
        ) {
          return "forbidden";
        }
        await client.query(
          "DELETE FROM team_member WHERE team_id = $1 AND account_id = $2",
          [input.teamId, input.targetAccountId],
        );
        await accept(client, input, "remove-member");
        await audit(client, {
          teamId: input.teamId,
          kind: "member-removed",
          actorAccountId: input.actorAccountId,
          targetAccountId: input.targetAccountId,
          role: state.targetRole,
          now: input.now,
        });
        return "accepted";
      });
    },

    async deleteTeam(input) {
      return transaction(pool, async (client) => {
        await cleanup(client, input.now);
        const repeated = await replay(client, input, "delete-team");
        if (repeated) return repeated;
        const state = await lockTeam(
          client,
          input.teamId,
          input.actorAccountId,
        );
        if (!state) return "not_found";
        if (state.actorRole !== "owner") return "forbidden";
        await accept(client, input, "delete-team");
        await client.query("DELETE FROM team_space WHERE id = $1", [
          input.teamId,
        ]);
        return "accepted";
      });
    },
  };
}
