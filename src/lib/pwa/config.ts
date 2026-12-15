import type { MetadataRoute, Route } from "next";
import type { PrecacheEntry } from "serwist";

import { locales, type Locale } from "@/lib/i18n/config";
import {
  getTool,
  hasToolCapability,
  isToolSlug,
  type ToolSlug,
} from "@/lib/tools/registry";

export const pwaThemeColor = "#2563eb";
export const pwaServiceWorkerUrl = "/serwist/sw.js";
export const pwaOfflineUrl = "/offline";
export const pwaOfflineToolsSegment = "offline-tools";

export const pwaPrecacheIgnoredParameters: RegExp[] = [
  /^utm_/,
  /^source$/,
  /^tool$/,
];

export function getPwaHelpUrl(locale: Locale): Route {
  return `/${locale}/help` as Route;
}

export function getPwaWorkflowsUrl(locale: Locale): Route {
  return `/${locale}/workflows` as Route;
}

export function getPwaProUrl(locale: Locale): Route {
  return `/${locale}/pro` as Route;
}

export interface PwaOfflineToolPath {
  locale: Locale;
  slug: ToolSlug;
}

export function getPwaOfflineToolsUrl(locale: Locale): Route {
  return `/${locale}/${pwaOfflineToolsSegment}` as Route;
}

export function resolvePwaOfflineToolPath(
  pathname: string,
): PwaOfflineToolPath | null {
  const segments = pathname.split("/");
  if (segments.length !== 4 || segments[0] !== "" || segments[2] !== "tools") {
    return null;
  }

  const locale = segments[1];
  const slug = segments[3];
  if (!locales.includes(locale as Locale) || !slug || !isToolSlug(slug)) {
    return null;
  }

  const tool = getTool(slug);
  if (!tool || !hasToolCapability(tool, "offline")) {
    return null;
  }

  return { locale: locale as Locale, slug };
}

// These large or optional static assets are cached after their first online
// use instead of inflating the default offline pack beyond its hard budget.
export const pwaOnDemandAssets = [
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
] as const;

// Next fingerprints bundled fonts and emits build-time routing manifests, so
// exclude the optional files with build-relative globs while the runtime
// static-asset policy caches the resolved URLs on demand.
export const pwaOnDemandBuildGlobs = [
  ".next/static/media/*.{woff,woff2}",
  ".next/static/*/_buildManifest.js",
  ".next/static/*/_clientMiddlewareManifest.js",
  ".next/static/*/_ssgManifest.js",
] as const;

export const pwaIcons = [
  {
    src: "/icons/icon-192.png",
    sizes: "192x192",
    type: "image/png",
    purpose: "any" as const,
  },
  {
    src: "/icons/icon-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "any" as const,
  },
  {
    src: "/icons/icon-maskable-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable" as const,
  },
];

export function getPwaManifest(locale: Locale): MetadataRoute.Manifest {
  const zh = locale === "zh";

  return {
    id: "/",
    name: zh
      ? "IT Tools — 隐私优先的开发者工具"
      : "IT Tools — Privacy-first developer utilities",
    short_name: "IT Tools",
    description: zh
      ? "在浏览器本地完成常用数据转换和开发任务。"
      : "Run common data conversion and developer tasks locally in your browser.",
    lang: zh ? "zh-CN" : "en",
    start_url: `/${locale}`,
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: pwaThemeColor,
    icons: pwaIcons,
  };
}

export function getPwaPrecacheEntries(revision: string): PrecacheEntry[] {
  const urls = new Set<string>([pwaOfflineUrl]);

  for (const locale of locales) {
    urls.add(`/${locale}`);
    urls.add(getPwaHelpUrl(locale));
    urls.add(getPwaWorkflowsUrl(locale));
    urls.add(getPwaProUrl(locale));
    urls.add(getPwaOfflineToolsUrl(locale));
  }

  return [...urls].map((url) => ({ url, revision }));
}
