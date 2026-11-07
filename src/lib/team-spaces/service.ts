import { createHmac } from "node:crypto";

import {
  isActiveAccountSession,
  isFreshAccountSession,
  type AccountSessionSnapshot,
} from "@/lib/pro/account-session";
import {
  getTeamSpaceAccess,
  isProEntitlementSnapshot,
} from "@/lib/pro/contracts";
import {
  uniqueHmacCandidates,
  type RegionalHmacKeyring,
} from "@/lib/security/regional-hmac";
import {
  createTeamInviteToken,
  parseTeamInviteToken,
  teamInviteLifetimeMs,
  teamMaximumMembers,
  teamMaximumOwnedSpaces,
  teamMaximumPendingInvites,
  teamSpaceSchemaVersion,
  type CreateTeamInviteRequest,
  type CreateTeamRequest,
  type DeleteTeamRequest,
  type RedeemTeamInviteRequest,
  type TeamAccess,
  type TeamMutationRequest,
  type UpdateTeamMemberRoleRequest,
} from "./contracts";
import type { TeamMutationStatus, TeamSpacesRepository } from "./repository";

export type TeamSpacesErrorCode =
  | "INVALID_REQUEST"
  | "UNAUTHENTICATED"
  | "REAUTHENTICATION_REQUIRED"
  | "ENTITLEMENT_REQUIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "QUOTA_EXCEEDED"
  | "INVITE_EXPIRED"
  | "UNAVAILABLE";

export interface TeamEntitlementAdapter {
  readEntitlement(accountId: string, now: number): Promise<unknown>;
}

function error(code: TeamSpacesErrorCode, requestId: string | null) {
  return {
    schemaVersion: teamSpaceSchemaVersion,
    ok: false as const,
    error: code,
    requestId,
  };
}

function hmac(secret: string, context: string, value: string) {
  return createHmac("sha256", secret)
    .update(`it-tools:team-spaces:${context}:v1\0`, "utf8")
    .update(value, "utf8")
    .digest("hex");
}

export function createTeamInviteHash(secret: string, token: string) {
  return hmac(secret, "invite", token);
}

function requestHash(secret: string, kind: string, value: unknown) {
  return hmac(secret, `request:${kind}`, JSON.stringify(value));
}

function requestHashCandidates(
  keyring: RegionalHmacKeyring,
  kind: string,
  value: unknown,
) {
  return uniqueHmacCandidates(keyring, (secret) =>
    requestHash(secret, kind, value),
  );
}

async function accessFor(
  entitlements: TeamEntitlementAdapter,
  accountId: string,
  now: number,
) {
  const snapshot = await entitlements.readEntitlement(accountId, now);
  return isProEntitlementSnapshot(snapshot)
    ? getTeamSpaceAccess(snapshot, now)
    : { read: false, write: false };
}

function accessLabel(access: { read: boolean; write: boolean }): TeamAccess {
  return access.write ? "write" : access.read ? "read" : "none";
}

function resultError(status: TeamMutationStatus, requestId: string) {
  return status === "conflict"
    ? error("INVALID_REQUEST", requestId)
    : status === "not_found"
      ? error("NOT_FOUND", requestId)
      : status === "forbidden"
        ? error("FORBIDDEN", requestId)
        : status === "quota_exceeded"
          ? error("QUOTA_EXCEEDED", requestId)
          : status === "expired"
            ? error("INVITE_EXPIRED", requestId)
            : null;
}

function activeSession(
  session: AccountSessionSnapshot | null,
  now: number,
  requestId: string | null,
) {
  return session && isActiveAccountSession(session, now)
    ? null
    : error("UNAUTHENTICATED", requestId);
}

function freshSession(
  session: AccountSessionSnapshot | null,
  now: number,
  requestId: string,
) {
  const inactive = activeSession(session, now, requestId);
  if (inactive) return inactive;
  return isFreshAccountSession(session, now)
    ? null
    : error("REAUTHENTICATION_REQUIRED", requestId);
}

export async function listTeamSpaces(input: {
  session: AccountSessionSnapshot | null;
  repository: TeamSpacesRepository;
  entitlements: TeamEntitlementAdapter;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const inactive = activeSession(input.session, now, null);
  if (inactive || !input.session) return inactive!;
  try {
    const ownAccess = await accessFor(
      input.entitlements,
      input.session.accountId,
      now,
    );
    const spaces = await input.repository.listSpaces(
      input.session.accountId,
      now,
    );
    const teams = await Promise.all(
      spaces.map(async (space) => {
        const access = await accessFor(
          input.entitlements,
          space.ownerAccountId,
          now,
        );
        const canManageInvites =
          space.role === "owner" || space.role === "admin";
        return {
          id: space.id,
          name: space.name,
          role: space.role,
          access: accessLabel(access),
          createdAt: space.createdAt,
          members: space.members,
          invites: canManageInvites ? space.invites : [],
          audit: space.audit,
        };
      }),
    );
    return {
      schemaVersion: teamSpaceSchemaVersion,
      ok: true as const,
      canCreate: ownAccess.write,
      limits: {
        maximumOwnedSpaces: teamMaximumOwnedSpaces,
        maximumMembers: teamMaximumMembers,
        maximumPendingInvites: teamMaximumPendingInvites,
      },
      teams,
    };
  } catch {
    return error("UNAVAILABLE", null);
  }
}

export async function createTeamSpace(input: {
  session: AccountSessionSnapshot | null;
  request: CreateTeamRequest;
  repository: TeamSpacesRepository;
  entitlements: TeamEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const invalidSession = freshSession(
    input.session,
    now,
    input.request.requestId,
  );
  if (invalidSession || !input.session) return invalidSession!;
  try {
    const access = await accessFor(
      input.entitlements,
      input.session.accountId,
      now,
    );
    if (!access.write)
      return error("ENTITLEMENT_REQUIRED", input.request.requestId);
    const status = await input.repository.createTeam({
      actorAccountId: input.session.accountId,
      teamId: input.request.teamId,
      name: input.request.name,
      requestId: input.request.requestId,
      requestHashes: requestHashCandidates(input.hmacKeyring, "create-team", {
        teamId: input.request.teamId,
        name: input.request.name,
      }),
      now,
    });
    const failed = resultError(status, input.request.requestId);
    if (failed) return failed;
    return {
      schemaVersion: teamSpaceSchemaVersion,
      ok: true as const,
      reference: input.request.requestId,
      teamId: input.request.teamId,
      replayed: status === "replayed",
    };
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}

export async function createTeamInvite(input: {
  session: AccountSessionSnapshot | null;
  teamId: string;
  request: CreateTeamInviteRequest;
  repository: TeamSpacesRepository;
  entitlements: TeamEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const invalidSession = freshSession(
    input.session,
    now,
    input.request.requestId,
  );
  if (invalidSession || !input.session) return invalidSession!;
  try {
    const authorization = await input.repository.readAuthorization(
      input.teamId,
      input.session.accountId,
    );
    if (!authorization) return error("NOT_FOUND", input.request.requestId);
    const access = await accessFor(
      input.entitlements,
      authorization.ownerAccountId,
      now,
    );
    if (!access.write)
      return error("ENTITLEMENT_REQUIRED", input.request.requestId);
    const token = createTeamInviteToken(
      input.request.inviteId,
      input.request.secret,
    );
    if (!token) return error("INVALID_REQUEST", input.request.requestId);
    const tokenHashes = uniqueHmacCandidates(input.hmacKeyring, (secret) =>
      createTeamInviteHash(secret, token),
    );
    const status = await input.repository.createInvite({
      actorAccountId: input.session.accountId,
      teamId: input.teamId,
      requestId: input.request.requestId,
      requestHashes: uniqueHmacCandidates(input.hmacKeyring, (secret) =>
        requestHash(secret, "create-invite", {
          inviteId: input.request.inviteId,
          role: input.request.role,
          tokenHash: createTeamInviteHash(secret, token),
        }),
      ),
      inviteId: input.request.inviteId,
      tokenHashes,
      role: input.request.role,
      now,
      expiresAt: now + teamInviteLifetimeMs,
    });
    const failed = resultError(status, input.request.requestId);
    if (failed) return failed;
    return {
      schemaVersion: teamSpaceSchemaVersion,
      ok: true as const,
      reference: input.request.requestId,
      inviteId: input.request.inviteId,
      expiresAt: now + teamInviteLifetimeMs,
      replayed: status === "replayed",
    };
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}

export async function redeemTeamInvite(input: {
  session: AccountSessionSnapshot | null;
  request: RedeemTeamInviteRequest;
  repository: TeamSpacesRepository;
  entitlements: TeamEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const invalidSession = freshSession(
    input.session,
    now,
    input.request.requestId,
  );
  if (invalidSession || !input.session) return invalidSession!;
  const parsed = parseTeamInviteToken(input.request.token);
  if (!parsed) return error("INVALID_REQUEST", input.request.requestId);
  try {
    const tokenHashes = uniqueHmacCandidates(input.hmacKeyring, (secret) =>
      createTeamInviteHash(secret, input.request.token),
    );
    const invitation = await input.repository.inspectInvite({
      inviteId: parsed.inviteId,
      tokenHashes,
      accountId: input.session.accountId,
      now,
    });
    if (!invitation) return error("INVITE_EXPIRED", input.request.requestId);
    const access = await accessFor(
      input.entitlements,
      invitation.ownerAccountId,
      now,
    );
    if (!access.write)
      return error("ENTITLEMENT_REQUIRED", input.request.requestId);
    const status = await input.repository.redeemInvite({
      actorAccountId: input.session.accountId,
      teamId: invitation.teamId,
      requestId: input.request.requestId,
      requestHashes: uniqueHmacCandidates(input.hmacKeyring, (secret) =>
        requestHash(secret, "redeem-invite", {
          inviteId: parsed.inviteId,
          tokenHash: createTeamInviteHash(secret, input.request.token),
        }),
      ),
      inviteId: parsed.inviteId,
      tokenHash: invitation.tokenHash,
      now,
    });
    const failed = resultError(status, input.request.requestId);
    if (failed) return failed;
    return {
      schemaVersion: teamSpaceSchemaVersion,
      ok: true as const,
      reference: input.request.requestId,
      teamId: invitation.teamId,
      replayed: status === "replayed",
    };
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}

async function authorizeTeamMutation(input: {
  session: AccountSessionSnapshot | null;
  teamId: string;
  requestId: string;
  repository: TeamSpacesRepository;
  entitlements: TeamEntitlementAdapter;
  now: number;
  requireWrite: boolean;
  targetAccountId?: string;
}) {
  const invalidSession = freshSession(
    input.session,
    input.now,
    input.requestId,
  );
  if (invalidSession || !input.session) return { error: invalidSession! };
  const authorization = await input.repository.readAuthorization(
    input.teamId,
    input.session.accountId,
    input.targetAccountId,
  );
  if (!authorization) return { error: error("NOT_FOUND", input.requestId) };
  if (input.requireWrite) {
    const access = await accessFor(
      input.entitlements,
      authorization.ownerAccountId,
      input.now,
    );
    if (!access.write) {
      return { error: error("ENTITLEMENT_REQUIRED", input.requestId) };
    }
  }
  return { session: input.session, authorization };
}

export async function updateTeamMemberRole(input: {
  session: AccountSessionSnapshot | null;
  teamId: string;
  targetAccountId: string;
  request: UpdateTeamMemberRoleRequest;
  repository: TeamSpacesRepository;
  entitlements: TeamEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const authorized = await authorizeTeamMutation({
      ...input,
      requestId: input.request.requestId,
      now,
      requireWrite: true,
    });
    if (authorized.error) return authorized.error;
    const status = await input.repository.updateMemberRole({
      actorAccountId: authorized.session!.accountId,
      teamId: input.teamId,
      targetAccountId: input.targetAccountId,
      role: input.request.role,
      requestId: input.request.requestId,
      requestHashes: requestHashCandidates(input.hmacKeyring, "change-role", {
        targetAccountId: input.targetAccountId,
        role: input.request.role,
      }),
      now,
    });
    const failed = resultError(status, input.request.requestId);
    return (
      failed ?? {
        schemaVersion: teamSpaceSchemaVersion,
        ok: true as const,
        reference: input.request.requestId,
        replayed: status === "replayed",
      }
    );
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}

export async function removeTeamMember(input: {
  session: AccountSessionSnapshot | null;
  teamId: string;
  targetAccountId: string;
  request: TeamMutationRequest;
  repository: TeamSpacesRepository;
  entitlements: TeamEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const authorized = await authorizeTeamMutation({
      ...input,
      requestId: input.request.requestId,
      now,
      requireWrite: false,
    });
    if (authorized.error) return authorized.error;
    const status = await input.repository.removeMember({
      actorAccountId: authorized.session!.accountId,
      teamId: input.teamId,
      targetAccountId: input.targetAccountId,
      requestId: input.request.requestId,
      requestHashes: requestHashCandidates(input.hmacKeyring, "remove-member", {
        targetAccountId: input.targetAccountId,
      }),
      now,
    });
    const failed = resultError(status, input.request.requestId);
    return (
      failed ?? {
        schemaVersion: teamSpaceSchemaVersion,
        ok: true as const,
        reference: input.request.requestId,
        replayed: status === "replayed",
      }
    );
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}

export async function revokeTeamInvite(input: {
  session: AccountSessionSnapshot | null;
  teamId: string;
  inviteId: string;
  request: TeamMutationRequest;
  repository: TeamSpacesRepository;
  entitlements: TeamEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const authorized = await authorizeTeamMutation({
      ...input,
      requestId: input.request.requestId,
      now,
      requireWrite: false,
    });
    if (authorized.error) return authorized.error;
    const status = await input.repository.revokeInvite({
      actorAccountId: authorized.session!.accountId,
      teamId: input.teamId,
      inviteId: input.inviteId,
      requestId: input.request.requestId,
      requestHashes: requestHashCandidates(input.hmacKeyring, "revoke-invite", {
        inviteId: input.inviteId,
      }),
      now,
    });
    const failed = resultError(status, input.request.requestId);
    return (
      failed ?? {
        schemaVersion: teamSpaceSchemaVersion,
        ok: true as const,
        reference: input.request.requestId,
        replayed: status === "replayed",
      }
    );
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}

export async function deleteTeamSpace(input: {
  session: AccountSessionSnapshot | null;
  teamId: string;
  request: DeleteTeamRequest;
  repository: TeamSpacesRepository;
  entitlements: TeamEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const authorized = await authorizeTeamMutation({
      ...input,
      requestId: input.request.requestId,
      now,
      requireWrite: false,
    });
    if (authorized.error) return authorized.error;
    const status = await input.repository.deleteTeam({
      actorAccountId: authorized.session!.accountId,
      teamId: input.teamId,
      requestId: input.request.requestId,
      requestHashes: requestHashCandidates(input.hmacKeyring, "delete-team", {
        teamId: input.teamId,
        confirmation: input.request.confirmation,
      }),
      now,
    });
    const failed = resultError(status, input.request.requestId);
    return (
      failed ?? {
        schemaVersion: teamSpaceSchemaVersion,
        ok: true as const,
        reference: input.request.requestId,
        replayed: status === "replayed",
      }
    );
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}
