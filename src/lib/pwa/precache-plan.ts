import type { PrecacheEntry } from "serwist";

import { locales, type Locale } from "@/lib/i18n/config";
import { offlineToolSlugs, type ToolSlug } from "@/lib/tools/catalog";
import { listCriticalWorkerUrls } from "@/lib/workers/manifest.mjs";

import {
  getPwaOfflineFallbackRoutes,
  getPwaPrecacheEntries,
  pwaOnDemandBuildGlobs,
  pwaPrecacheRuntimeAssets,
  type PwaOfflineFallbackRoute,
} from "./offline-config";
import { pwaOnDemandAssets } from "./on-demand-assets";

export const pwaPrecacheManifestSchemaVersion = 1;

export const pwaPrecacheBuildGlob =
  ".next/static/**/*.{js,css,html,ico,apng,png,avif,jpg,jpeg,gif,svg,webp,json,webmanifest,woff,woff2,ts}";

export interface PwaPrecachePlan {
  revision: string;
  locales: readonly Locale[];
  offlineTools: readonly ToolSlug[];
  fixedRouteEntries: readonly PrecacheEntry[];
  criticalWorkerUrls: readonly string[];
  publicPrecacheAssets: readonly string[];
  onDemandAssets: readonly string[];
  globPatterns: readonly string[];
  globIgnores: readonly string[];
  offlineFallbackRoutes: readonly PwaOfflineFallbackRoute[];
}

export interface PwaPrecacheManifestEntry {
  url: string;
  revision: string | null;
}

export interface PwaPrecacheManifest {
  schemaVersion: typeof pwaPrecacheManifestSchemaVersion;
  entries: PwaPrecacheManifestEntry[];
}

export interface PwaPrecacheBuildEntry {
  url: string;
  revision?: string | null;
  integrity?: string;
  size: number;
}

export interface PwaPrecacheManifestBuildEntry extends PwaPrecacheManifestEntry {
  integrity?: string;
  size: number;
}

export function createPwaPrecachePlan(revision: string): PwaPrecachePlan {
  const criticalWorkerUrls = listCriticalWorkerUrls();
  const publicPrecacheAssets = [
    ...new Set([...pwaPrecacheRuntimeAssets, ...criticalWorkerUrls]),
  ]
    .sort()
    .reverse();

  return {
    revision,
    locales,
    offlineTools: offlineToolSlugs,
    fixedRouteEntries: getPwaPrecacheEntries(revision),
    criticalWorkerUrls,
    publicPrecacheAssets,
    onDemandAssets: pwaOnDemandAssets,
    globPatterns: [
      pwaPrecacheBuildGlob,
      ...publicPrecacheAssets.map((url) => `public${url}`),
    ],
    globIgnores: [
      ...pwaOnDemandAssets.map((url) => `public${url}`),
      ...pwaOnDemandBuildGlobs,
    ],
    offlineFallbackRoutes: getPwaOfflineFallbackRoutes(),
  };
}

export function normalizePwaPrecacheUrl(url: string): string {
  if (url.startsWith(".next/")) {
    return `/_next/${url.slice(".next/".length)}`;
  }
  if (url.startsWith("public/")) {
    return `/${url.slice("public/".length)}`;
  }
  return url;
}

export function applyPwaPrecachePlan(
  entries: readonly PwaPrecacheBuildEntry[],
  fixedRouteEntries: readonly PrecacheEntry[],
): PwaPrecacheManifestBuildEntry[] {
  return [
    ...entries.map((entry) => ({
      ...entry,
      url: normalizePwaPrecacheUrl(entry.url),
      revision: entry.revision ?? null,
    })),
    ...fixedRouteEntries.map((entry) => ({
      ...entry,
      revision: entry.revision ?? null,
      size: 0,
    })),
  ];
}

export function createPwaPrecacheManifest(
  entries: readonly Pick<PwaPrecacheManifestEntry, "url" | "revision">[],
): PwaPrecacheManifest {
  const manifestEntries = entries.map(({ url, revision }) => ({
    url,
    revision: revision ?? null,
  }));
  if (
    new Set(manifestEntries.map((entry) => entry.url)).size !==
    manifestEntries.length
  ) {
    throw new Error("Duplicate PWA precache entry URL.");
  }

  return {
    schemaVersion: pwaPrecacheManifestSchemaVersion,
    entries: manifestEntries,
  };
}
