import { deploymentRuntimeRegions } from "../../src/lib/deployment/runtime-contract.mjs";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function includesAll(source, values, label) {
  for (const value of values) {
    assert(
      source.includes(value),
      `${label} is missing expected regional copy`,
    );
  }
}

function excludesAll(source, values, label) {
  for (const value of values) {
    assert(!source.includes(value), `${label} exposes forbidden regional copy`);
  }
}

const expectedCapabilityIds = [
  "feedback",
  "auth",
  "billing",
  "workflow-sync",
  "account-lifecycle",
  "account-deletion-worker",
  "automation-api",
  "team-spaces",
];

export const regionalSmokeCheckedPaths = [
  "/api/health",
  "/api/internal/deployment-readiness",
  "/en",
  "/zh",
  "/en/help",
  "/zh/help",
  "/en/pro",
  "/zh/pro",
  "/en/offline-tools",
  "/zh/offline-tools",
  "/en/manifest.webmanifest",
  "/zh/manifest.webmanifest",
  "/serwist/sw.js",
];

export async function verifyRegionalDeployment(
  { baseUrl, region, revision, readinessSecret, forbiddenOrigin, plan },
  fetcher = fetch,
) {
  assert(deploymentRuntimeRegions.includes(region), "smoke region is invalid");
  assert(/^[0-9a-f]{40}$/.test(revision), "smoke revision is invalid");
  assert(readinessSecret.length >= 32, "smoke readiness secret is invalid");
  const base = new URL(baseUrl);
  assert(
    base.protocol === "https:" ||
      (base.protocol === "http:" &&
        (base.hostname === "127.0.0.1" || base.hostname === "localhost")),
    "smoke base URL must be HTTPS or loopback HTTP",
  );
  assert(base.pathname === "/", "smoke base URL must be an origin");
  const evidenceMode = base.protocol === "https:" ? "staging" : "ci-local";
  let planOrigin = null;
  if (plan !== undefined) {
    assert(
      plan?.schemaVersion === 1 &&
        plan.crossRegionFallback === false &&
        plan.crossRegionDataSync === false,
      "smoke deployment plan is invalid",
    );
    assert(plan.revision === revision, "smoke plan revision does not match");
    const regionPlan = plan.regions?.[region];
    assert(
      regionPlan && typeof regionPlan.origin === "string",
      "smoke plan region is missing",
    );
    planOrigin = regionPlan.origin;
  }
  if (evidenceMode === "staging") {
    assert(planOrigin !== null, "staging smoke requires a deployment plan");
    assert(
      base.origin === planOrigin,
      "staging smoke origin does not match the deployment plan",
    );
  }

  async function request(path, init = {}) {
    const response = await fetcher(new URL(path, base), {
      ...init,
      signal: AbortSignal.timeout(10_000),
    });
    assert(
      !response.url || new URL(response.url).origin === base.origin,
      `${path} redirected outside the selected region`,
    );
    return response;
  }

  const health = await request("/api/health");
  assert(health.status === 200, "runtime health failed");
  assert(
    health.headers.get("cache-control")?.includes("no-store"),
    "health is cacheable",
  );
  const healthBody = await health.json();
  assert(
    healthBody.ok === true &&
      healthBody.region === region &&
      healthBody.revision === revision,
    "runtime health identity mismatch",
  );
  const healthHead = await request("/api/health", { method: "HEAD" });
  assert(healthHead.status === 200, "runtime HEAD health failed");

  const unauthorized = await request("/api/internal/deployment-readiness");
  assert(unauthorized.status === 401, "readiness is not protected");
  const readiness = await request("/api/internal/deployment-readiness", {
    headers: { Authorization: `Bearer ${readinessSecret}` },
  });
  assert(readiness.status === 200, "protected readiness failed");
  assert(
    readiness.headers.get("cache-control")?.includes("no-store"),
    "readiness is cacheable",
  );
  const readinessBody = await readiness.json();
  assert(
    readinessBody.ok === true && readinessBody.deploymentRegion === region,
    "readiness region mismatch",
  );
  assert(
    Array.isArray(readinessBody.capabilities) &&
      readinessBody.capabilities.length === expectedCapabilityIds.length &&
      readinessBody.capabilities.every(
        (entry, index) =>
          entry.id === expectedCapabilityIds[index] &&
          entry.state === "disabled",
      ),
    "local-only rehearsal has an invalid server capability state",
  );

  const documents = {};
  for (const path of [
    "/en",
    "/zh",
    "/en/help",
    "/zh/help",
    "/en/pro",
    "/zh/pro",
    "/en/offline-tools",
    "/zh/offline-tools",
  ]) {
    const response = await request(path);
    assert(response.status === 200, `${path} is unavailable`);
    const body = await response.text();
    assert(
      !forbiddenOrigin || !body.includes(forbiddenOrigin),
      `${path} references the other region`,
    );
    documents[path] = body;
  }
  includesAll(documents["/en"], ["Privacy-first developer toolbox"], "/en");
  includesAll(documents["/zh"], ["隐私优先的开发者工具箱"], "/zh");
  includesAll(
    documents["/en/help"],
    ["V1 does not provide cross-region sign-in, teams, or automatic sync."],
    "/en/help",
  );
  includesAll(
    documents["/zh/help"],
    ["首版不跨区统一登录、团队或自动同步。"],
    "/zh/help",
  );

  if (region === "global") {
    includesAll(
      documents["/en/pro"],
      ["Plan preview · sales not open", "Keep using free tools"],
      "/en/pro",
    );
    includesAll(
      documents["/zh/pro"],
      ["方案预览 · 尚未开放销售", "继续使用免费工具"],
      "/zh/pro",
    );
    excludesAll(
      documents["/en/pro"],
      ["Pro is not yet available in mainland China", "Sign in and start trial"],
      "/en/pro",
    );
  } else {
    includesAll(
      documents["/en/pro"],
      ["Pro is not yet available in mainland China", "Keep using free tools"],
      "/en/pro",
    );
    includesAll(
      documents["/zh/pro"],
      ["中国大陆区尚未开放 Pro", "继续使用免费工具"],
      "/zh/pro",
    );
    excludesAll(
      documents["/en/pro"],
      ["Plan preview · sales not open", "Sign in and start trial"],
      "/en/pro",
    );
    excludesAll(documents["/zh/pro"], ["登录并开始试用"], "/zh/pro");
  }

  for (const locale of ["en", "zh"]) {
    const manifestResponse = await request(`/${locale}/manifest.webmanifest`);
    assert(
      manifestResponse.status === 200,
      `${locale} manifest is unavailable`,
    );
    const manifest = await manifestResponse.json();
    assert(
      manifest.start_url === `/${locale}` && manifest.scope === "/",
      `${locale} manifest has an invalid scope`,
    );
  }
  const worker = await request("/serwist/sw.js");
  assert(worker.status === 200, "service worker is unavailable");
  assert(
    worker.headers.get("cache-control")?.includes("no-store") &&
      worker.headers.get("service-worker-allowed") === "/",
    "service worker headers are unsafe",
  );
  const workerBody = await worker.text();
  assert(
    !forbiddenOrigin || !workerBody.includes(forbiddenOrigin),
    "service worker references the other region",
  );

  return {
    schemaVersion: 1,
    ok: true,
    region,
    revision,
    origin: base.origin,
    evidenceMode,
    serverCapabilities: "disabled",
    checkedPaths: regionalSmokeCheckedPaths,
    crossRegionReferenceFound: false,
  };
}
