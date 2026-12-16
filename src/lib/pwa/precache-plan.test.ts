import { describe, expect, it } from "vitest";

import { locales } from "@/lib/i18n/config";
import { offlineToolSlugs } from "@/lib/tools/catalog";
import {
  listCriticalWorkerUrls,
  listOnDemandWorkerUrls,
} from "@/lib/workers/manifest.mjs";

import {
  getPwaOfflineFallbackRoutes,
  getPwaPrecacheEntries,
  pwaOnDemandBuildGlobs,
  pwaPrecacheRuntimeAssets,
} from "./offline-config";
import {
  applyPwaPrecachePlan,
  createPwaPrecacheManifest,
  createPwaPrecachePlan,
  pwaPrecacheBuildGlob,
  pwaPrecacheManifestSchemaVersion,
} from "./precache-plan";
import { pwaOnDemandAssets } from "./on-demand-assets";

describe("PWA precache plan", () => {
  it("derives fixed and fallback routes from locale configuration and catalog", () => {
    const plan = createPwaPrecachePlan("test-revision");

    expect(plan.revision).toBe("test-revision");
    expect(plan.locales).toEqual(locales);
    expect(plan.offlineTools).toEqual(offlineToolSlugs);
    expect(plan.fixedRouteEntries).toEqual(
      getPwaPrecacheEntries("test-revision"),
    );
    expect(plan.offlineFallbackRoutes).toEqual(getPwaOfflineFallbackRoutes());
  });

  it("derives public precache assets from config and worker manifest without on-demand overlap", () => {
    const plan = createPwaPrecachePlan("test-revision");
    const expectedPublicAssets = [
      "/workers/tiktoken_bg.wasm",
      "/workers/text.worker.js",
      "/workers/tabular.worker.js",
      "/workers/pdf-pages.worker.js",
      "/workers/image-transformation.worker.js",
      "/workers/hash-hmac.worker.js",
      "/workers/file-inspection.worker.js",
      "/workers/encoding.worker.js",
      "/workers/data-transform.worker.js",
      "/workers/barcode.worker.js",
      "/workers/ai-development.worker.js",
    ];

    expect(plan.criticalWorkerUrls).toEqual(listCriticalWorkerUrls());
    expect(plan.publicPrecacheAssets).toEqual(expectedPublicAssets);
    expect(new Set(plan.publicPrecacheAssets).size).toBe(
      plan.publicPrecacheAssets.length,
    );
    expect(plan.publicPrecacheAssets).toEqual(
      expect.arrayContaining([
        ...pwaPrecacheRuntimeAssets,
        ...listCriticalWorkerUrls(),
      ]),
    );
    expect(
      plan.publicPrecacheAssets.filter((url) =>
        pwaOnDemandAssets.includes(url),
      ),
    ).toEqual([]);
    expect(
      plan.publicPrecacheAssets.filter((url) =>
        listOnDemandWorkerUrls().includes(url),
      ),
    ).toEqual([]);
    expect(plan.onDemandAssets).toEqual(pwaOnDemandAssets);

    expect(plan.globPatterns).toEqual([
      pwaPrecacheBuildGlob,
      ...expectedPublicAssets.map((url) => `public${url}`),
    ]);
    expect(plan.globIgnores).toEqual([
      ...pwaOnDemandAssets.map((url) => `public${url}`),
      ...pwaOnDemandBuildGlobs,
    ]);
  });

  it("normalizes build paths and appends fixed routes in order", () => {
    const buildEntries = [
      {
        url: ".next/static/chunks/app.js",
        revision: null,
        size: 120,
      },
      {
        url: "public/workers/text.worker.js",
        revision: "worker-hash",
        size: 80,
      },
    ];
    const fixedRoutes = [
      { url: "/offline", revision: "test-revision" },
      { url: "/zh", revision: "test-revision" },
    ];

    const manifestEntries = applyPwaPrecachePlan(buildEntries, fixedRoutes);

    expect(manifestEntries).toEqual([
      {
        url: "/_next/static/chunks/app.js",
        revision: null,
        size: 120,
      },
      {
        url: "/workers/text.worker.js",
        revision: "worker-hash",
        size: 80,
      },
      {
        url: "/offline",
        revision: "test-revision",
        size: 0,
      },
      {
        url: "/zh",
        revision: "test-revision",
        size: 0,
      },
    ]);
    expect(createPwaPrecacheManifest(manifestEntries)).toEqual({
      schemaVersion: pwaPrecacheManifestSchemaVersion,
      entries: [
        { url: "/_next/static/chunks/app.js", revision: null },
        { url: "/workers/text.worker.js", revision: "worker-hash" },
        { url: "/offline", revision: "test-revision" },
        { url: "/zh", revision: "test-revision" },
      ],
    });
  });

  it("fails closed when manifest URLs are duplicated", () => {
    expect(() =>
      createPwaPrecacheManifest([
        { url: "/offline", revision: null },
        { url: "/offline", revision: null },
      ]),
    ).toThrow("Duplicate PWA precache entry URL.");
  });
});
