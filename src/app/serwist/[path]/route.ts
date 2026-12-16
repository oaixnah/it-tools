import { createSerwistRoute } from "@serwist/turbopack";

import {
  getPwaPrecacheEntries,
  pwaOnDemandBuildGlobs,
} from "@/lib/pwa/offline-config";
import { pwaOnDemandAssets } from "@/lib/pwa/on-demand-assets";

const revision = process.env.NEXT_PUBLIC_PWA_REVISION ?? "development";

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    additionalPrecacheEntries: getPwaPrecacheEntries(revision),
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
    maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
    globPatterns: [
      ".next/static/**/*.{js,css,html,ico,apng,png,avif,jpg,jpeg,gif,svg,webp,json,webmanifest,woff,woff2,ts}",
      "public/**/*",
    ],
    globIgnores: [
      ...pwaOnDemandAssets.map((url) => `public${url}`),
      ...pwaOnDemandBuildGlobs,
    ],
  });
