import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  keyring: {
    current: "readiness-secret-value-that-is-at-least-32",
    previous: null,
  } as { current: string; previous: string | null } | null,
  authorized: true,
  configuration: {
    schemaVersion: 1,
    ok: true,
    deploymentRegion: "global",
    issues: [],
    capabilities: [],
  },
  report: {
    schemaVersion: 1,
    ok: true,
    deploymentRegion: "global",
    issues: [],
    capabilities: [],
    checkedAt: "2026-08-02T00:00:00.000Z",
  },
  probe: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({
  getAuthRuntime: () => ({ pool: { query: vi.fn() } }),
}));

vi.mock("@/lib/deployment-readiness/config", () => ({
  readDeploymentReadinessKeyring: () => mocks.keyring,
  evaluateDeploymentConfiguration: () => mocks.configuration,
}));

vi.mock("@/lib/deployment-readiness/database", () => ({
  probeDeploymentReadiness: (...args: unknown[]) => mocks.probe(...args),
}));

vi.mock("@/lib/deployment-readiness/http", () => ({
  hasDeploymentReadinessAuthorization: () => mocks.authorized,
}));

import { GET } from "@/app/api/internal/deployment-readiness/route";

describe("deployment readiness route", () => {
  beforeEach(() => {
    mocks.keyring = {
      current: "readiness-secret-value-that-is-at-least-32",
      previous: null,
    };
    mocks.authorized = true;
    mocks.report.ok = true;
    mocks.probe.mockReset();
    mocks.probe.mockImplementation(async () => mocks.report);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fails closed when its independent secret is unavailable", async () => {
    mocks.keyring = null;
    const response = await GET(
      new Request("https://tools.example/api/internal/deployment-readiness"),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, error: "UNAVAILABLE" });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(mocks.probe).not.toHaveBeenCalled();
  });

  it("returns the same private unauthorized response without probing", async () => {
    mocks.authorized = false;
    const response = await GET(
      new Request("https://tools.example/api/internal/deployment-readiness"),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ ok: false, error: "UNAUTHORIZED" });
    expect(mocks.probe).not.toHaveBeenCalled();
  });

  it("returns a sanitized report and uses 503 when a required check fails", async () => {
    const ready = await GET(
      new Request("https://tools.example/api/internal/deployment-readiness"),
    );
    expect(ready.status).toBe(200);
    expect(await ready.json()).toMatchObject({
      ok: true,
      deploymentRegion: "global",
    });
    expect(ready.headers.get("cache-control")).toBe(
      "private, no-store, max-age=0",
    );

    mocks.report.ok = false;
    const unavailable = await GET(
      new Request("https://tools.example/api/internal/deployment-readiness"),
    );
    expect(unavailable.status).toBe(503);
    expect(await unavailable.json()).toMatchObject({ ok: false });
  });

  it("maps unexpected probe failures to a content-free unavailable response", async () => {
    mocks.probe.mockRejectedValueOnce(new Error("database details"));
    const response = await GET(
      new Request("https://tools.example/api/internal/deployment-readiness"),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, error: "UNAVAILABLE" });
  });

  it("rejects addresses outside the configured internal allowlist", async () => {
    vi.stubEnv("IT_TOOLS_CLIENT_IP_HEADER", "x-real-ip");
    vi.stubEnv("IT_TOOLS_INTERNAL_ALLOWED_CIDRS", "203.0.113.0/24");
    const response = await GET(
      new Request("https://tools.example/api/internal/deployment-readiness", {
        headers: { "x-real-ip": "198.51.100.9" },
      }),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(mocks.probe).not.toHaveBeenCalled();
  });

  it("rate limits internal requests without leaking probe details", async () => {
    vi.stubEnv("IT_TOOLS_CLIENT_IP_HEADER", "x-real-ip");
    vi.stubEnv("IT_TOOLS_INTERNAL_RATE_LIMIT_PER_MINUTE", "1");
    const request = () =>
      new Request("https://tools.example/api/internal/deployment-readiness", {
        headers: { "x-real-ip": "198.51.100.77" },
      });
    expect((await GET(request())).status).toBe(200);
    const limited = await GET(request());
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
    expect(await limited.json()).toEqual({
      ok: false,
      error: "RATE_LIMITED",
    });
    expect(mocks.probe).toHaveBeenCalledTimes(1);
  });
});
