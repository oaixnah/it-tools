import type { MetadataRoute, Route } from "next";
import type { PrecacheEntry } from "serwist";

import { locales, type Locale } from "@/lib/i18n/config";
import { offlineToolSlugs, type ToolSlug } from "@/lib/tools/catalog";
import { isToolSlug } from "@/lib/tools/registry";

export const pwaThemeColor = "#2563eb";
export const pwaServiceWorkerUrl = "/serwist/sw.js";
export const pwaOfflineUrl = "/offline";
export const pwaOfflineToolsSegment = "offline-tools";

// Critical tokenizer runtime needed by the precached AI worker.
export const pwaPrecacheRuntimeAssets = ["/workers/tiktoken_bg.wasm"] as const;

export const pwaPrecacheIgnoredParameters: RegExp[] = [
  /^utm_/,
  /^source$/,
  /^tool$/,
];

export function getPwaHomeUrl(locale: Locale): Route {
  return `/${locale}` as Route;
}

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
  if (
    !locales.includes(locale as Locale) ||
    !slug ||
    !isToolSlug(slug) ||
    !offlineToolSlugs.includes(slug)
  ) {
    return null;
  }

  return { locale: locale as Locale, slug };
}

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

export interface PwaOfflineFallbackRoute {
  locale: Locale | null;
  url: string;
}

export function getPwaOfflineFallbackRoutes(): readonly PwaOfflineFallbackRoute[] {
  return [
    ...locales.map((locale) => ({
      locale,
      url: getPwaOfflineToolsUrl(locale),
    })),
    { locale: null, url: pwaOfflineUrl },
  ];
}

export function matchesPwaOfflineFallbackRequest(
  locale: Locale | null,
  request: Pick<Request, "url" | "destination">,
): boolean {
  if (request.destination !== "document") return false;
  if (locale === null) return true;
  const resolved = resolvePwaOfflineToolPath(new URL(request.url).pathname);
  return resolved?.locale === locale;
}

export function getPwaPrecacheEntries(revision: string): PrecacheEntry[] {
  const urls = new Set<string>([pwaOfflineUrl]);

  for (const locale of locales) {
    urls.add(getPwaHomeUrl(locale));
    urls.add(getPwaHelpUrl(locale));
    urls.add(getPwaWorkflowsUrl(locale));
    urls.add(getPwaProUrl(locale));
    urls.add(getPwaOfflineToolsUrl(locale));
  }

  return [...urls].map((url) => ({ url, revision }));
}
