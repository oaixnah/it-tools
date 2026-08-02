import { describe, expect, it } from "vitest";

import { readTeamSpacesServerConfig } from "./config";

function environment(overrides: Record<string, string> = {}) {
  return {
    NODE_ENV: "test",
    IT_TOOLS_DEPLOYMENT_REGION: "global",
    DATABASE_URL: "postgres://user:pass@db.example/tools",
    BETTER_AUTH_URL: "https://tools.example",
    BETTER_AUTH_SECRET: "a".repeat(32),
    RESEND_API_KEY: "re_test",
    AUTH_FROM_EMAIL: "IT Tools <auth@example.com>",
    STRIPE_SECRET_KEY: `sk_test_${"s".repeat(24)}`,
    STRIPE_WEBHOOK_SECRET: `whsec_${"w".repeat(24)}`,
    STRIPE_PRO_MONTHLY_PRICE_ID: "price_monthly",
    STRIPE_PRO_YEARLY_PRICE_ID: "price_yearly",
    IT_TOOLS_TEAM_SPACES_ENABLED: "true",
    TEAM_INVITE_SECRET: "t".repeat(32),
    ...overrides,
  } as NodeJS.ProcessEnv;
}

describe("Team spaces config", () => {
  it("requires global billing, an explicit flag, and a regional invite secret", () => {
    expect(readTeamSpacesServerConfig(environment())).toEqual({
      deploymentRegion: "global",
      inviteHmacKeyring: {
        current: "t".repeat(32),
        previous: null,
      },
    });
    expect(
      readTeamSpacesServerConfig(
        environment({ IT_TOOLS_TEAM_SPACES_ENABLED: "false" }),
      ),
    ).toBeNull();
    expect(
      readTeamSpacesServerConfig(
        environment({ IT_TOOLS_DEPLOYMENT_REGION: "cn" }),
      ),
    ).toBeNull();
    expect(
      readTeamSpacesServerConfig(environment({ TEAM_INVITE_SECRET: "short" })),
    ).toBeNull();
    expect(
      readTeamSpacesServerConfig(
        environment({ TEAM_INVITE_SECRET_PREVIOUS: "p".repeat(32) }),
      ),
    ).toMatchObject({
      inviteHmacKeyring: {
        current: "t".repeat(32),
        previous: "p".repeat(32),
      },
    });
    expect(
      readTeamSpacesServerConfig(
        environment({ TEAM_INVITE_SECRET_PREVIOUS: "t".repeat(32) }),
      ),
    ).toBeNull();
  });
});
