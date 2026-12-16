/// <reference lib="esnext" />
/// <reference lib="webworker" />

import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import {
  CacheFirst,
  ExpirationPlugin,
  NetworkFirst,
  NetworkOnly,
  Serwist,
  type RuntimeCaching,
} from "serwist";

import {
  isCacheableAppRequest,
  isStaticAppAsset,
} from "@/lib/pwa/cache-policy";
import {
  getPwaOfflineToolsUrl,
  pwaOfflineUrl,
  pwaPrecacheIgnoredParameters,
  resolvePwaOfflineToolPath,
} from "@/lib/pwa/offline-config";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

function canCache({
  request,
  sameOrigin,
  url,
}: {
  request: Request;
  sameOrigin: boolean;
  url: URL;
}) {
  return isCacheableAppRequest({
    method: request.method,
    sameOrigin,
    pathname: url.pathname,
    hasAuthorization: request.headers.has("authorization"),
  });
}

export const runtimeCaching: RuntimeCaching[] = [
  {
    matcher: (options) =>
      canCache(options) && isStaticAppAsset(options.url.pathname),
    method: "GET",
    handler: new CacheFirst({
      cacheName: "it-tools-static",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 160,
          maxAgeSeconds: 30 * 24 * 60 * 60,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: (options) =>
      canCache(options) && options.request.headers.get("RSC") === "1",
    method: "GET",
    handler: new NetworkFirst({
      cacheName: "it-tools-rsc",
      networkTimeoutSeconds: 3,
      plugins: [
        new ExpirationPlugin({
          maxEntries: 64,
          maxAgeSeconds: 7 * 24 * 60 * 60,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: (options) =>
      canCache(options) && options.request.mode === "navigate",
    method: "GET",
    handler: new NetworkFirst({
      cacheName: "it-tools-pages",
      networkTimeoutSeconds: 3,
      plugins: [
        new ExpirationPlugin({
          maxEntries: 64,
          maxAgeSeconds: 7 * 24 * 60 * 60,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: /.*/i,
    method: "GET",
    handler: new NetworkOnly(),
  },
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: {
    cleanupOutdatedCaches: true,
    concurrency: 10,
    ignoreURLParametersMatching: pwaPrecacheIgnoredParameters,
  },
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: true,
  disableDevLogs: true,
  runtimeCaching,
  fallbacks: {
    entries: [
      {
        url: getPwaOfflineToolsUrl("zh"),
        matcher({ request }) {
          const resolved = resolvePwaOfflineToolPath(
            new URL(request.url).pathname,
          );
          return (
            request.destination === "document" && resolved?.locale === "zh"
          );
        },
      },
      {
        url: getPwaOfflineToolsUrl("en"),
        matcher({ request }) {
          const resolved = resolvePwaOfflineToolPath(
            new URL(request.url).pathname,
          );
          return (
            request.destination === "document" && resolved?.locale === "en"
          );
        },
      },
      {
        url: pwaOfflineUrl,
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
