import { describe, expect, it } from "vitest";

import {
  providerSessionToSnapshot,
  readActiveAccountId,
  readActiveAccountSession,
} from "./session";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";

function provider(createdAt: number, expiresAt: number) {
  return {
    api: {
      getSession: async () => ({
        session: {
          id: sessionId,
          authenticationMethod: "email-magic-link",
          createdAt: new Date(createdAt),
          expiresAt: new Date(expiresAt),
          token: "private",
        },
        user: { id: accountId, email: "private@example.com" },
      }),
    },
  };
}

describe("server session helpers", () => {
  it("projects provider sessions to active internal snapshots", async () => {
    const auth = provider(1_000, 20_000);
    await expect(
      readActiveAccountSession(auth, new Headers(), 2_000),
    ).resolves.toEqual({
      schemaVersion: 1,
      sessionId,
      accountId,
      authenticationMethod: "email-magic-link",
      createdAt: 1_000,
      lastVerifiedAt: 1_000,
      expiresAt: 20_000,
    });
    await expect(readActiveAccountId(auth, new Headers(), 2_000)).resolves.toBe(
      accountId,
    );
  });

  it("rejects inactive and malformed provider sessions", async () => {
    await expect(
      readActiveAccountSession(provider(1_000, 20_000), new Headers(), 20_000),
    ).resolves.toBeNull();
    await expect(
      readActiveAccountId(provider(5_000, 20_000), new Headers(), 2_000),
    ).resolves.toBeNull();
    expect(providerSessionToSnapshot(null)).toBeNull();
    expect(providerSessionToSnapshot({ session: {}, user: {} })).toBeNull();
  });
});
