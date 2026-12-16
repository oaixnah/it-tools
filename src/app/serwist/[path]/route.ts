import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { createSerwistRoute } from "@serwist/turbopack";

import {
  applyPwaPrecachePlan,
  createPwaPrecacheManifest,
  createPwaPrecachePlan,
} from "@/lib/pwa/precache-plan";

const revision = process.env.NEXT_PUBLIC_PWA_REVISION ?? "development";
const plan = createPwaPrecachePlan(revision);
const precacheManifestPath = resolve(
  process.cwd(),
  ".next/pwa-precache-manifest.json",
);

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
    maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
    globPatterns: [...plan.globPatterns],
    globIgnores: [...plan.globIgnores],
    manifestTransforms: [
      async (entries) => {
        const manifest = applyPwaPrecachePlan(entries, plan.fixedRouteEntries);
        await writeFile(
          precacheManifestPath,
          `${JSON.stringify(createPwaPrecacheManifest(manifest), null, 2)}\n`,
        );
        return { manifest, warnings: [] };
      },
    ],
  });
