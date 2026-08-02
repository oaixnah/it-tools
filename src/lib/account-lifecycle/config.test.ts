import { describe, expect, it } from "vitest";

import {
  getAccountLifecyclePublicAvailability,
  readAccountLifecycleServerConfig,
} from "./config";

function environment(overrides: Record<string, string> = {}) {
  return {
    IT_TOOLS_DEPLOYMENT_REGION: "global",
    DATABASE_URL: "postgres://user:pass@db.example/tools",
    BETTER_AUTH_URL: "https://tools.example",
    BETTER_AUTH_SECRET: "a".repeat(32),
    RESEND_API_KEY: "re_test",
    AUTH_FROM_EMAIL: "IT Tools <auth@example.com>",
    IT_TOOLS_ACCOUNT_LIFECYCLE_ENABLED: "true",
    ACCOUNT_DELETION_SECRET: "d".repeat(32),
    ...overrides,
  } as NodeJS.ProcessEnv;
}

describe("account lifecycle config", () => {
  it("requires an explicit feature flag and independent deletion secret", () => {
    expect(readAccountLifecycleServerConfig(environment())).toEqual({
      deploymentRegion: "global",
      deletionSecret: "d".repeat(32),
    });
    expect(
      readAccountLifecycleServerConfig(
        environment({ IT_TOOLS_ACCOUNT_LIFECYCLE_ENABLED: "false" }),
      ),
    ).toBeNull();
    expect(
      readAccountLifecycleServerConfig(
        environment({ ACCOUNT_DELETION_SECRET: "short" }),
      ),
    ).toBeNull();
    expect(
      getAccountLifecyclePublicAvailability(
        environment({ ACCOUNT_DELETION_SECRET: "" }),
      ),
    ).toEqual({ resetSyncKey: false, deleteAccount: false });
  });
});
