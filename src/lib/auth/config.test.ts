import { describe, expect, it } from "vitest";

import { getAuthPublicAvailability, readAuthServerConfig } from "./config";

function environment(
  overrides: Record<string, string | undefined> = {},
): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "production",
    IT_TOOLS_DEPLOYMENT_REGION: "global",
    DATABASE_URL: "postgresql://user:password@db.example.com:5432/tools",
    BETTER_AUTH_URL: "https://tools.example.com",
    BETTER_AUTH_SECRET: "a-32-character-minimum-auth-secret-value",
    RESEND_API_KEY: "re_test",
    AUTH_FROM_EMAIL: "IT Tools <login@example.com>",
    GITHUB_CLIENT_ID: "github-client",
    GITHUB_CLIENT_SECRET: "github-secret",
    ...overrides,
  };
}

describe("auth configuration", () => {
  it("accepts the global deployment and exposes only configured methods", () => {
    const config = readAuthServerConfig(
      environment({ GITHUB_CLIENT_ID: "", GITHUB_CLIENT_SECRET: "" }),
    );
    expect(config).toMatchObject({
      deploymentRegion: "global",
      baseUrl: "https://tools.example.com",
      resend: { apiKey: "re_test" },
      github: null,
    });
    expect(
      getAuthPublicAvailability(
        environment({ GITHUB_CLIENT_ID: "", GITHUB_CLIENT_SECRET: "" }),
      ),
    ).toEqual({
      available: true,
      deploymentRegion: "global",
      methods: { emailMagicLink: true, github: false },
    });
  });

  it("keeps the same provider-neutral contract for a future China deployment", () => {
    expect(
      readAuthServerConfig(environment({ IT_TOOLS_DEPLOYMENT_REGION: "cn" }))
        ?.deploymentRegion,
    ).toBe("cn");
  });

  it.each([
    { BETTER_AUTH_SECRET: "too-short" },
    { BETTER_AUTH_URL: "http://tools.example.com" },
    { DATABASE_URL: "https://db.example.com" },
    { IT_TOOLS_DEPLOYMENT_REGION: "unknown" },
  ])("fails closed for malformed required settings", (override) => {
    expect(readAuthServerConfig(environment(override))).toBeNull();
  });

  it("does not enable a provider when only half of its configuration exists", () => {
    const config = readAuthServerConfig(
      environment({
        RESEND_API_KEY: "",
        AUTH_FROM_EMAIL: "login@example.com",
        GITHUB_CLIENT_SECRET: "",
      }),
    );
    expect(config?.resend).toBeNull();
    expect(config?.github).toBeNull();
    expect(
      getAuthPublicAvailability(
        environment({
          RESEND_API_KEY: "",
          AUTH_FROM_EMAIL: "login@example.com",
          GITHUB_CLIENT_SECRET: "",
        }),
      ).available,
    ).toBe(false);
  });
});
