import { listOnDemandWorkerUrls } from "@/lib/workers/manifest.mjs";

// These large or optional static assets are cached after their first online
// use instead of inflating the default offline pack beyond its hard budget.
export const pwaOnDemandAssets = [
  "/icons/apple-touch-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/workers/brotli_wasm_bg.wasm",
  ...listOnDemandWorkerUrls(),
] as const;
