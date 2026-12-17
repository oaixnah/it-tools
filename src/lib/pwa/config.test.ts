import { describe, expect, it } from "vitest";

import pwaBudget from "../../../config/pwa-budget.json";
import { locales } from "@/lib/i18n/config";
import {
  getToolHref,
  hasToolCapability,
  toolRegistry,
} from "@/lib/tools/registry";
import {
  getPwaHomeUrl,
  getPwaManifest,
  getPwaHelpUrl,
  getPwaOfflineFallbackRoutes,
  getPwaProUrl,
  getPwaWorkflowsUrl,
  getPwaOfflineToolsUrl,
  getPwaPrecacheEntries,
  matchesPwaOfflineFallbackRequest,
  pwaIcons,
  pwaOfflineUrl,
  pwaOnDemandAssets,
  pwaOnDemandBuildGlobs,
  pwaPrecacheIgnoredParameters,
  resolvePwaOfflineToolPath,
} from "./config";

describe("PWA configuration", () => {
  it("keeps an ordered module-batch budget above the verified baseline", () => {
    expect(pwaBudget.baseline).toEqual({
      commit: "222bc0c",
      offlineTools: 47,
      entries: 118,
      bytes: 12_760_761,
    });

    for (const thresholds of Object.values(pwaBudget.thresholds)) {
      expect(thresholds.target).toBeGreaterThan(0);
      expect(thresholds.warning).toBeGreaterThan(thresholds.target);
      expect(thresholds.hard).toBeGreaterThan(thresholds.warning);
    }

    expect(pwaBudget.thresholds.entries.target).toBeGreaterThanOrEqual(
      pwaBudget.baseline.entries + 2 * 5,
    );
    expect(pwaBudget.thresholds.bytes.target).toBeGreaterThan(
      pwaBudget.baseline.bytes,
    );
  });

  it("precaches one offline tool shell per locale instead of every tool page", () => {
    const entries = getPwaPrecacheEntries("test-revision");
    const urls = entries.map((entry) => entry.url);

    expect(new Set(urls).size).toBe(urls.length);
    expect(urls).toContain(pwaOfflineUrl);

    for (const locale of locales) {
      expect(urls).toContain(`/${locale}`);
      expect(urls).toContain(getPwaHelpUrl(locale));
      expect(urls).toContain(getPwaWorkflowsUrl(locale));
      expect(urls).toContain(getPwaProUrl(locale));
      expect(urls).toContain(getPwaOfflineToolsUrl(locale));
      expect(urls).not.toContain(`/${locale}/manifest.webmanifest`);

      for (const tool of toolRegistry) {
        if (hasToolCapability(tool, "offline")) {
          const href = getToolHref(locale, tool.slug);
          expect(urls).not.toContain(href);
          expect(resolvePwaOfflineToolPath(href)).toEqual({
            locale,
            slug: tool.slug,
          });
        }
      }
    }

    const offlineToolCount = toolRegistry.filter((tool) =>
      hasToolCapability(tool, "offline"),
    ).length;
    expect(offlineToolCount).toBeGreaterThan(0);
    expect(entries).toHaveLength(1 + locales.length * 5);
    expect(entries.every((entry) => entry.revision === "test-revision")).toBe(
      true,
    );
  });

  it("matches only exact localized registered offline tool paths", () => {
    expect(resolvePwaOfflineToolPath("/en/tools/json-formatter")).toEqual({
      locale: "en",
      slug: "json-formatter",
    });
    expect(resolvePwaOfflineToolPath("/zh/tools/cors-analyzer")).toEqual({
      locale: "zh",
      slug: "cors-analyzer",
    });

    for (const pathname of [
      "/tools/json-formatter",
      "/fr/tools/json-formatter",
      "/en/tool/json-formatter",
      "/en/tools/not-registered",
      "/en/tools/json-formatter/",
      "/en/tools/json-formatter/nested",
      "/en/offline-tools",
      "/api/tools/json-formatter",
    ]) {
      expect(resolvePwaOfflineToolPath(pathname)).toBeNull();
    }
  });

  it("derives precache and fallback routes from locale order", () => {
    expect(locales.map(getPwaHomeUrl)).toEqual(["/zh", "/en"]);
    expect(
      getPwaPrecacheEntries("test-revision").map((entry) => entry.url),
    ).toEqual([
      "/offline",
      "/zh",
      "/zh/help",
      "/zh/workflows",
      "/zh/pro",
      "/zh/offline-tools",
      "/en",
      "/en/help",
      "/en/workflows",
      "/en/pro",
      "/en/offline-tools",
    ]);

    const fallbackRoutes = getPwaOfflineFallbackRoutes();
    expect(fallbackRoutes.map((route) => route.url)).toEqual([
      "/zh/offline-tools",
      "/en/offline-tools",
      "/offline",
    ]);
    expect(new Set(fallbackRoutes.map((route) => route.url)).size).toBe(
      fallbackRoutes.length,
    );
  });

  it("matches offline fallback requests by document destination and locale", () => {
    const request = (
      pathname: string,
      destination: RequestDestination = "document",
    ) =>
      ({
        url: `https://it-tools.test${pathname}`,
        destination,
      }) satisfies Pick<Request, "url" | "destination">;

    expect(
      matchesPwaOfflineFallbackRequest(
        "zh",
        request("/zh/tools/json-formatter"),
      ),
    ).toBe(true);
    expect(
      matchesPwaOfflineFallbackRequest(
        "en",
        request("/zh/tools/json-formatter"),
      ),
    ).toBe(false);
    expect(
      matchesPwaOfflineFallbackRequest(
        "en",
        request("/en/tools/json-formatter"),
      ),
    ).toBe(true);
    expect(
      matchesPwaOfflineFallbackRequest(
        "zh",
        request("/en/tools/json-formatter"),
      ),
    ).toBe(false);
    expect(
      matchesPwaOfflineFallbackRequest(
        "zh",
        request("/zh/tools/not-registered"),
      ),
    ).toBe(false);
    expect(
      matchesPwaOfflineFallbackRequest(
        null,
        request("/zh/tools/json-formatter"),
      ),
    ).toBe(true);
    expect(
      matchesPwaOfflineFallbackRequest(null, request("/fr/elsewhere")),
    ).toBe(true);

    for (const locale of [...locales, null]) {
      expect(
        matchesPwaOfflineFallbackRequest(
          locale,
          request("/zh/tools/json-formatter", "script"),
        ),
      ).toBe(false);
    }
  });

  it("ignores non-routing query parameters when matching precached pages", () => {
    const ignored = (name: string) =>
      pwaPrecacheIgnoredParameters.some((pattern) => pattern.test(name));

    expect(ignored("utm_source")).toBe(true);
    expect(ignored("source")).toBe(true);
    expect(ignored("tool")).toBe(true);
    expect(ignored("page")).toBe(false);
  });

  it.each(locales)("creates an installable manifest for %s", (locale) => {
    const manifest = getPwaManifest(locale);

    expect(manifest.id).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.start_url).toBe(`/${locale}`);
    expect(manifest.display).toBe("standalone");
    expect(manifest.orientation).toBe("any");
    expect(manifest.icons).toEqual(pwaIcons);
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sizes: "192x192" }),
        expect.objectContaining({ sizes: "512x512", purpose: "any" }),
        expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
      ]),
    );
  });

  it.each(locales)("keeps localized manifest metadata for %s", (locale) => {
    const manifest = getPwaManifest(locale);
    const expected =
      locale === "zh"
        ? {
            name: "IT Tools — 隐私优先的开发者工具",
            short_name: "IT Tools",
            description: "在浏览器本地完成常用数据转换和开发任务。",
            lang: "zh-CN",
          }
        : {
            name: "IT Tools — Privacy-first developer utilities",
            short_name: "IT Tools",
            description:
              "Run common data conversion and developer tasks locally in your browser.",
            lang: "en",
          };

    expect({
      name: manifest.name,
      short_name: manifest.short_name,
      description: manifest.description,
      lang: manifest.lang,
    }).toEqual(expected);
  });

  it("keeps optional static assets in the on-demand offline package", () => {
    expect(new Set(pwaOnDemandAssets).size).toBe(pwaOnDemandAssets.length);
    expect(pwaOnDemandAssets).toEqual([
      "/icons/apple-touch-icon.png",
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/icon-maskable-512.png",
      "/workers/brotli_wasm_bg.wasm",
      "/workers/certificate.worker.js",
      "/workers/codegen.worker.js",
      "/workers/checksum.worker.js",
      "/workers/code-format.worker.js",
      "/workers/compression.worker.js",
      "/workers/data-diff.worker.js",
      "/workers/delimited-data.worker.js",
      "/workers/expression.worker.js",
      "/workers/markdown.worker.js",
      "/workers/merge-conflict.worker.js",
      "/workers/password-strength.worker.js",
      "/workers/regex.worker.js",
      "/workers/schema.worker.js",
      "/workers/serialization.worker.js",
      "/workers/text-generator.worker.js",
      "/workers/text-diff.worker.js",
      "/workers/unicode.worker.js",
    ]);

    expect(new Set(pwaOnDemandBuildGlobs).size).toBe(
      pwaOnDemandBuildGlobs.length,
    );
    expect(pwaOnDemandBuildGlobs).toEqual([
      ".next/static/media/*.{woff,woff2}",
      ".next/static/*/_buildManifest.js",
      ".next/static/*/_clientMiddlewareManifest.js",
      ".next/static/*/_ssgManifest.js",
    ]);
  });
});
