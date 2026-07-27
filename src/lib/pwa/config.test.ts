import { describe, expect, it } from "vitest";

import pwaBudget from "../../../config/pwa-budget.json";
import { locales } from "@/lib/i18n/config";
import {
  getToolHref,
  hasToolCapability,
  toolRegistry,
} from "@/lib/tools/registry";
import {
  getPwaManifest,
  getPwaPrecacheEntries,
  pwaIcons,
  pwaOfflineUrl,
  pwaOnDemandAssets,
  pwaOnDemandBuildGlobs,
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

  it("precaches every localized offline-capable tool exactly once", () => {
    const entries = getPwaPrecacheEntries("test-revision");
    const urls = entries.map((entry) => entry.url);

    expect(new Set(urls).size).toBe(urls.length);
    expect(urls).toContain(pwaOfflineUrl);

    for (const locale of locales) {
      expect(urls).toContain(`/${locale}`);
      expect(urls).not.toContain(`/${locale}/manifest.webmanifest`);

      for (const tool of toolRegistry) {
        if (hasToolCapability(tool, "offline")) {
          expect(urls).toContain(getToolHref(locale, tool.slug));
        }
      }
    }

    const offlineToolCount = toolRegistry.filter((tool) =>
      hasToolCapability(tool, "offline"),
    ).length;
    expect(offlineToolCount).toBe(47);
    expect(entries).toHaveLength(1 + locales.length * (1 + offlineToolCount));
    expect(entries.every((entry) => entry.revision === "test-revision")).toBe(
      true,
    );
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
      "/workers/tabular.worker.js",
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
