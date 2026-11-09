import { describe, expect, it, vi } from "vitest";

import contract from "../../../config/deployment-regions.json";
import { createRegionalDeploymentPlan } from "./artifact-plan.mjs";
import { verifyRegionalDeployment } from "./regional-smoke.mjs";

const revision = "a".repeat(40);
const readinessSecret = "regional-readiness-secret-value-123456";
const capabilityIds = [
  "feedback",
  "auth",
  "billing",
  "workflow-sync",
  "account-lifecycle",
  "account-deletion-worker",
  "automation-api",
  "team-spaces",
];

function deploymentPlan() {
  return createRegionalDeploymentPlan(
    {
      revision,
      global: {
        origin: "https://tools.example.com",
        image: `registry.global.example/it-tools/app@sha256:${"1".repeat(64)}`,
        firstDeploy: true,
      },
      cn: {
        origin: "https://tools.example.cn",
        image: `registry.cn.example/it-tools/app@sha256:${"2".repeat(64)}`,
        firstDeploy: true,
      },
    },
    contract,
  );
}

function regionalFetcher(
  region: "global" | "cn",
  overrides: Record<string, string> = {},
) {
  const enPro =
    region === "global"
      ? "Plan preview · sales not open Keep using free tools"
      : "Pro is not yet available in mainland China Keep using free tools";
  const zhPro =
    region === "global"
      ? "方案预览 · 尚未开放销售 继续使用免费工具"
      : "中国大陆区尚未开放 Pro 继续使用免费工具";
  const documents: Record<string, string> = {
    "/en": "Privacy-first developer toolbox",
    "/zh": "隐私优先的开发者工具箱",
    "/en/help":
      "V1 does not provide cross-region sign-in, teams, or automatic sync.",
    "/zh/help": "首版不跨区统一登录、团队或自动同步。",
    "/en/pro": enPro,
    "/zh/pro": zhPro,
    "/en/offline-tools": "Offline tools",
    "/zh/offline-tools": "离线工具",
    ...overrides,
  };
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.pathname === "/api/health") {
      if (init?.method === "HEAD") return new Response(null, { status: 200 });
      return Response.json(
        { ok: true, region, revision },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (url.pathname === "/api/internal/deployment-readiness") {
      const authorization = new Headers(init?.headers).get("authorization");
      if (!authorization) return Response.json({}, { status: 401 });
      return Response.json(
        {
          ok: true,
          deploymentRegion: region,
          capabilities: capabilityIds.map((id) => ({
            id,
            state: "disabled",
            issues: [],
          })),
        },
        { status: 200, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    if (url.pathname.endsWith("/manifest.webmanifest")) {
      const locale = url.pathname.split("/")[1];
      return Response.json({ start_url: `/${locale}`, scope: "/" });
    }
    if (url.pathname === "/serwist/sw.js") {
      return new Response("service-worker", {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "Service-Worker-Allowed": "/",
        },
      });
    }
    const document = documents[url.pathname];
    return document === undefined
      ? new Response("missing", { status: 404 })
      : new Response(document, { status: 200 });
  }) as unknown as typeof fetch;
}

describe("regional deployment smoke contract", () => {
  it.each(["global", "cn"] as const)(
    "verifies the %s local-only regional surface",
    async (region) => {
      const report = await verifyRegionalDeployment(
        {
          baseUrl: "http://127.0.0.1:3100",
          region,
          revision,
          readinessSecret,
          forbiddenOrigin: "https://other-region.example",
        },
        regionalFetcher(region),
      );
      expect(report).toMatchObject({
        ok: true,
        region,
        revision,
        origin: "http://127.0.0.1:3100",
        evidenceMode: "ci-local",
        serverCapabilities: "disabled",
        crossRegionReferenceFound: false,
      });
      expect(report.checkedPaths).toContain("/serwist/sw.js");
    },
  );

  it("binds staging smoke to the deployment plan", async () => {
    const plan = deploymentPlan();
    const report = await verifyRegionalDeployment(
      {
        baseUrl: "https://tools.example.com",
        region: "global",
        revision,
        readinessSecret,
        plan,
      },
      regionalFetcher("global"),
    );
    expect(report).toMatchObject({
      ok: true,
      region: "global",
      revision,
      origin: "https://tools.example.com",
      evidenceMode: "staging",
    });
  });

  it("rejects staging smoke without a deployment plan", async () => {
    await expect(
      verifyRegionalDeployment(
        {
          baseUrl: "https://tools.example.com",
          region: "global",
          revision,
          readinessSecret,
        },
        regionalFetcher("global"),
      ),
    ).rejects.toThrow(/requires a deployment plan/);
  });

  it("rejects staging smoke from another origin", async () => {
    await expect(
      verifyRegionalDeployment(
        {
          baseUrl: "https://other.example.com",
          region: "global",
          revision,
          readinessSecret,
          plan: deploymentPlan(),
        },
        regionalFetcher("global"),
      ),
    ).rejects.toThrow(/origin does not match/);
  });

  it("rejects a plan from another revision", async () => {
    const plan = createRegionalDeploymentPlan(
      {
        revision: "b".repeat(40),
        global: {
          origin: "https://tools.example.com",
          image: `registry.global.example/it-tools/app@sha256:${"1".repeat(64)}`,
          firstDeploy: true,
        },
        cn: {
          origin: "https://tools.example.cn",
          image: `registry.cn.example/it-tools/app@sha256:${"2".repeat(64)}`,
          firstDeploy: true,
        },
      },
      contract,
    );
    await expect(
      verifyRegionalDeployment(
        {
          baseUrl: "https://tools.example.com",
          region: "global",
          revision,
          readinessSecret,
          plan,
        },
        regionalFetcher("global"),
      ),
    ).rejects.toThrow(/revision does not match/);
  });

  it("keeps loopback smoke ci-local even when a plan is supplied", async () => {
    const report = await verifyRegionalDeployment(
      {
        baseUrl: "http://127.0.0.1:3100",
        region: "global",
        revision,
        readinessSecret,
        plan: deploymentPlan(),
      },
      regionalFetcher("global"),
    );
    expect(report.evidenceMode).toBe("ci-local");
  });

  it("rejects cross-region references in documents", async () => {
    await expect(
      verifyRegionalDeployment(
        {
          baseUrl: "http://127.0.0.1:3100",
          region: "cn",
          revision,
          readinessSecret,
          forbiddenOrigin: "https://global.example.com",
        },
        regionalFetcher("cn", {
          "/en/help":
            "V1 does not provide cross-region sign-in, teams, or automatic sync. https://global.example.com",
        }),
      ),
    ).rejects.toThrow(/references the other region/);
  });

  it("rejects a redirect outside the selected region", async () => {
    const base = regionalFetcher("cn");
    const fetcher = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const response = await base(input, init);
        Object.defineProperty(response, "url", {
          value: "https://global.example.com/en",
        });
        return response;
      },
    ) as unknown as typeof fetch;
    await expect(
      verifyRegionalDeployment(
        {
          baseUrl: "http://127.0.0.1:3100",
          region: "cn",
          revision,
          readinessSecret,
        },
        fetcher,
      ),
    ).rejects.toThrow(/redirected outside the selected region/);
  });

  it("rejects an unexpectedly enabled server capability", async () => {
    const base = regionalFetcher("global");
    const fetcher = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        if (
          url.pathname === "/api/internal/deployment-readiness" &&
          new Headers(init?.headers).has("authorization")
        ) {
          return Response.json(
            {
              ok: true,
              deploymentRegion: "global",
              capabilities: [{ id: "auth", state: "ready", issues: [] }],
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
          );
        }
        return base(input, init);
      },
    ) as unknown as typeof fetch;
    await expect(
      verifyRegionalDeployment(
        {
          baseUrl: "http://127.0.0.1:3100",
          region: "global",
          revision,
          readinessSecret,
        },
        fetcher,
      ),
    ).rejects.toThrow(/invalid server capability state/);
  });

  it("rejects an incomplete server capability report", async () => {
    const base = regionalFetcher("global");
    const fetcher = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        if (
          url.pathname === "/api/internal/deployment-readiness" &&
          new Headers(init?.headers).has("authorization")
        ) {
          return Response.json(
            {
              ok: true,
              deploymentRegion: "global",
              capabilities: [],
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
          );
        }
        return base(input, init);
      },
    ) as unknown as typeof fetch;
    await expect(
      verifyRegionalDeployment(
        {
          baseUrl: "http://127.0.0.1:3100",
          region: "global",
          revision,
          readinessSecret,
        },
        fetcher,
      ),
    ).rejects.toThrow(/invalid server capability state/);
  });
});
