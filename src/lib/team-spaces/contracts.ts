import { isUuid } from "@/lib/pro/contracts";

export const teamSpaceSchemaVersion = 1 as const;
export const teamNameMaximumCharacters = 60;
export const teamMaximumOwnedSpaces = 3;
export const teamMaximumMembers = 25;
export const teamMaximumPendingInvites = 25;
export const teamInviteLifetimeMs = 7 * 24 * 60 * 60 * 1_000;
export const teamAuditRetentionMs = 90 * 24 * 60 * 60 * 1_000;
export const teamOperationRetentionMs = 24 * 60 * 60 * 1_000;
export const deleteTeamConfirmation = "DELETE TEAM" as const;

export const teamRoles = ["owner", "admin", "member", "viewer"] as const;
export const teamInviteRoles = ["admin", "member", "viewer"] as const;
export type TeamRole = (typeof teamRoles)[number];
export type TeamInviteRole = (typeof teamInviteRoles)[number];
export type TeamAccess = "none" | "read" | "write";

export interface TeamMemberSnapshot {
  accountId: string;
  role: TeamRole;
  joinedAt: number;
  current: boolean;
}

export interface TeamInviteSnapshot {
  id: string;
  role: TeamInviteRole;
  createdAt: number;
  expiresAt: number;
}

export interface TeamAuditSnapshot {
  id: string;
  kind:
    | "team-created"
    | "invite-created"
    | "invite-revoked"
    | "member-joined"
    | "member-role-changed"
    | "member-removed";
  actorAccountId: string | null;
  targetAccountId: string | null;
  role: TeamRole | null;
  occurredAt: number;
}

export interface TeamSpaceSnapshot {
  id: string;
  name: string;
  role: TeamRole;
  access: TeamAccess;
  createdAt: number;
  members: TeamMemberSnapshot[];
  invites: TeamInviteSnapshot[];
  audit: TeamAuditSnapshot[];
}

export interface CreateTeamRequest {
  schemaVersion: typeof teamSpaceSchemaVersion;
  requestId: string;
  teamId: string;
  name: string;
}

export interface CreateTeamInviteRequest {
  schemaVersion: typeof teamSpaceSchemaVersion;
  requestId: string;
  inviteId: string;
  role: TeamInviteRole;
  secret: string;
}

export interface RedeemTeamInviteRequest {
  schemaVersion: typeof teamSpaceSchemaVersion;
  requestId: string;
  token: string;
}

export interface UpdateTeamMemberRoleRequest {
  schemaVersion: typeof teamSpaceSchemaVersion;
  requestId: string;
  role: TeamInviteRole;
}

export interface TeamMutationRequest {
  schemaVersion: typeof teamSpaceSchemaVersion;
  requestId: string;
}

export interface DeleteTeamRequest extends TeamMutationRequest {
  confirmation: typeof deleteTeamConfirmation;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(value: object, keys: readonly string[]) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return (
    actual.length === expected.length &&
    actual.every((key, index) => key === expected[index])
  );
}

export function normalizeTeamName(name: string) {
  return name.trim().replace(/\s+/gu, " ");
}

export function isTeamName(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const normalized = normalizeTeamName(value);
  return (
    normalized.length > 0 &&
    normalized.length <= teamNameMaximumCharacters &&
    !/\p{Cc}/u.test(normalized)
  );
}

export function isTeamInviteSecret(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    value.length !== 43 ||
    !/^[A-Za-z0-9_-]{43}$/u.test(value)
  ) {
    return false;
  }
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  return alphabet.indexOf(value.at(-1)!) % 4 === 0;
}

export function createTeamInviteToken(inviteId: string, secret: string) {
  return isUuid(inviteId) && isTeamInviteSecret(secret)
    ? `itv_v1_${inviteId}_${secret}`
    : null;
}

export function parseTeamInviteToken(value: unknown) {
  if (typeof value !== "string" || value.length !== 87) return null;
  const match = /^itv_v1_([0-9a-f-]{36})_([A-Za-z0-9_-]{43})$/iu.exec(value);
  if (!match || !isUuid(match[1]) || !isTeamInviteSecret(match[2])) {
    return null;
  }
  return { inviteId: match[1].toLowerCase(), token: value };
}

export function parseCreateTeamRequest(
  value: unknown,
): CreateTeamRequest | null {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ["schemaVersion", "requestId", "teamId", "name"]) ||
    value.schemaVersion !== teamSpaceSchemaVersion ||
    !isUuid(value.requestId) ||
    !isUuid(value.teamId) ||
    !isTeamName(value.name)
  ) {
    return null;
  }
  return {
    schemaVersion: teamSpaceSchemaVersion,
    requestId: value.requestId,
    teamId: value.teamId,
    name: normalizeTeamName(value.name),
  };
}

export function parseCreateTeamInviteRequest(
  value: unknown,
): CreateTeamInviteRequest | null {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      "schemaVersion",
      "requestId",
      "inviteId",
      "role",
      "secret",
    ]) ||
    value.schemaVersion !== teamSpaceSchemaVersion ||
    !isUuid(value.requestId) ||
    !isUuid(value.inviteId) ||
    !teamInviteRoles.includes(value.role as TeamInviteRole) ||
    !isTeamInviteSecret(value.secret)
  ) {
    return null;
  }
  return value as unknown as CreateTeamInviteRequest;
}

export function parseRedeemTeamInviteRequest(
  value: unknown,
): RedeemTeamInviteRequest | null {
  return isRecord(value) &&
    hasExactKeys(value, ["schemaVersion", "requestId", "token"]) &&
    value.schemaVersion === teamSpaceSchemaVersion &&
    isUuid(value.requestId) &&
    parseTeamInviteToken(value.token)
    ? (value as unknown as RedeemTeamInviteRequest)
    : null;
}

export function parseUpdateTeamMemberRoleRequest(
  value: unknown,
): UpdateTeamMemberRoleRequest | null {
  return isRecord(value) &&
    hasExactKeys(value, ["schemaVersion", "requestId", "role"]) &&
    value.schemaVersion === teamSpaceSchemaVersion &&
    isUuid(value.requestId) &&
    teamInviteRoles.includes(value.role as TeamInviteRole)
    ? (value as unknown as UpdateTeamMemberRoleRequest)
    : null;
}

export function parseTeamMutationRequest(
  value: unknown,
): TeamMutationRequest | null {
  return isRecord(value) &&
    hasExactKeys(value, ["schemaVersion", "requestId"]) &&
    value.schemaVersion === teamSpaceSchemaVersion &&
    isUuid(value.requestId)
    ? { schemaVersion: teamSpaceSchemaVersion, requestId: value.requestId }
    : null;
}

export function parseDeleteTeamRequest(
  value: unknown,
): DeleteTeamRequest | null {
  return isRecord(value) &&
    hasExactKeys(value, ["schemaVersion", "requestId", "confirmation"]) &&
    value.schemaVersion === teamSpaceSchemaVersion &&
    isUuid(value.requestId) &&
    value.confirmation === deleteTeamConfirmation
    ? (value as unknown as DeleteTeamRequest)
    : null;
}
