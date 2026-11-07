import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("Team spaces migration", () => {
  it("keeps invitations hashed and excludes tool or workflow content", async () => {
    const sql = await readFile(
      new URL("../../../migrations/007-team-spaces.sql", import.meta.url),
      "utf8",
    );
    expect(sql).toContain('CREATE TABLE "team_space"');
    expect(sql).toContain('CREATE TABLE "team_member"');
    expect(sql).toContain('CREATE TABLE "team_invite"');
    expect(sql).toContain('"token_hash"');
    expect(sql).toContain('CREATE TABLE "team_audit_event"');
    expect(sql).not.toMatch(
      /raw_token|secret|email|tool_input|workflow|ciphertext|plaintext/u,
    );
  });
});
