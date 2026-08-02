import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  report: {
    schemaVersion: 1 as const,
    ok: true,
    region: "global" as "global" | "cn" | null,
    origin: "https://tools.example.com" as string | null,
    revision: "a".repeat(40) as string | null,
    issues: [] as string[],
  },
}));

vi.mock("@/lib/deployment/runtime-contract.mjs", () => ({
  evaluateDeploymentRuntime: () => mocks.report,
}));

import { GET, HEAD } from "@/app/api/health/route";

describe("deployment health route", () => {
  beforeEach(() => {
    mocks.report.ok = true;
    mocks.report.region = "global";
    mocks.report.revision = "a".repeat(40);
    mocks.report.issues = [];
  });

  it("returns only the region and immutable revision when healthy", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      ok: true,
      service: "it-tools",
      region: "global",
      revision: "a".repeat(40),
    });
    expect(response.headers.get("cache-control")).toBe("no-store, max-age=0");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("fails without exposing configuration details", async () => {
    mocks.report.ok = false;
    mocks.report.region = null;
    mocks.report.revision = null;
    mocks.report.issues = ["CN_PROVIDER_CONFIGURED"];
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      ok: false,
      service: "it-tools",
      error: "DEPLOYMENT_IDENTITY_INVALID",
    });
  });

  it("supports content-free load-balancer probes", async () => {
    expect((await HEAD()).status).toBe(200);
    mocks.report.ok = false;
    expect((await HEAD()).status).toBe(503);
  });
});
