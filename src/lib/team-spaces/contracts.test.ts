import { describe, expect, it } from "vitest";

import {
  createTeamInviteToken,
  parseCreateTeamInviteRequest,
  parseCreateTeamRequest,
  parseDeleteTeamRequest,
  parseRedeemTeamInviteRequest,
  parseTeamInviteToken,
} from "./contracts";

const requestId = "00000000-0000-4000-8000-000000000001";
const teamId = "00000000-0000-4000-8000-000000000002";
const inviteId = "00000000-0000-4000-8000-000000000003";
const secret = "A".repeat(43);

describe("Team space contracts", () => {
  it("normalizes exact team creation requests", () => {
    expect(
      parseCreateTeamRequest({
        schemaVersion: 1,
        requestId,
        teamId,
        name: "  Platform   team  ",
      }),
    ).toMatchObject({ name: "Platform team" });
    expect(
      parseCreateTeamRequest({
        schemaVersion: 1,
        requestId,
        teamId,
        name: "Platform",
        owner: "client-controlled",
      }),
    ).toBeNull();
  });

  it("round-trips one-time invite tokens and rejects owner invitations", () => {
    const token = createTeamInviteToken(inviteId, secret)!;
    expect(parseTeamInviteToken(token)).toEqual({ inviteId, token });
    expect(
      parseCreateTeamInviteRequest({
        schemaVersion: 1,
        requestId,
        inviteId,
        role: "viewer",
        secret,
      }),
    ).not.toBeNull();
    expect(
      parseCreateTeamInviteRequest({
        schemaVersion: 1,
        requestId,
        inviteId,
        role: "owner",
        secret,
      }),
    ).toBeNull();
    expect(
      parseRedeemTeamInviteRequest({
        schemaVersion: 1,
        requestId,
        token,
      }),
    ).not.toBeNull();
  });

  it("requires the exact destructive team confirmation", () => {
    expect(
      parseDeleteTeamRequest({
        schemaVersion: 1,
        requestId,
        confirmation: "DELETE TEAM",
      }),
    ).not.toBeNull();
    expect(
      parseDeleteTeamRequest({
        schemaVersion: 1,
        requestId,
        confirmation: "delete team",
      }),
    ).toBeNull();
  });
});
