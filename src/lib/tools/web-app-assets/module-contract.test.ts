import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";

import {
  createImagePackageArchiveBlob,
  createImagePackageZip,
} from "../image-transformation/image-package";
import {
  imageTransformationWorkerTimeoutMs,
  imageTransformationWorkerUrl,
  maximumImagePackageOutputBytes,
  maximumRasterImageDimension,
  maximumRasterImageInputBytes,
  maximumRasterImagePixels,
} from "../image-transformation/types";
import { getTool, hasToolCapability } from "../registry";
import { generateWebAppManifest } from "../web-app-manifest/transform";
import { pwaIconPackageFiles, webAppManifestStandardIcons } from "./contract";

const webAppAssetSlugs = [
  "web-app-manifest-generator",
  "favicon-package-generator",
  "pwa-icon-package-generator",
] as const;

describe("web application asset module contract", () => {
  it("keeps Manifest icon paths aligned with the PWA package", () => {
    expect(webAppManifestStandardIcons).toEqual([
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ]);
    expect(webAppManifestStandardIcons.map(({ src }) => src)).toEqual(
      pwaIconPackageFiles.map((fileName) => `/icons/${fileName}`),
    );

    const result = generateWebAppManifest({
      version: 1,
      name: "Offline Toolbox",
      shortName: "Toolbox",
      description: "Local utilities",
      id: "/tools/",
      startUrl: "/tools/",
      scope: "/tools/",
      display: "standalone",
      orientation: "any",
      direction: "auto",
      language: "en",
      themeColor: "#112233",
      backgroundColor: "#FFFFFF",
      includeStandardIcons: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(result.value.manifest.icons).toEqual(webAppManifestStandardIcons);
  });

  it("keeps image packages inside one shared worker and resource envelope", () => {
    expect({
      input: maximumRasterImageInputBytes,
      pixels: maximumRasterImagePixels,
      dimension: maximumRasterImageDimension,
      output: maximumImagePackageOutputBytes,
      timeout: imageTransformationWorkerTimeoutMs,
      worker: imageTransformationWorkerUrl,
    }).toEqual({
      input: 25 * 1024 * 1024,
      pixels: 40_000_000,
      dimension: 8192,
      output: 32 * 1024 * 1024,
      timeout: 30_000,
      worker: "/workers/image-transformation.worker.js",
    });
  });

  it("creates deterministic ZIP bytes and an isolated archive Blob", async () => {
    const files = {
      "icon.png": new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
      "readme.txt": new TextEncoder().encode("offline"),
    };
    const first = createImagePackageZip(files);
    const second = createImagePackageZip(files);
    expect(first).toEqual(second);
    expect(Object.keys(unzipSync(first))).toEqual(["icon.png", "readme.txt"]);

    const blob = createImagePackageArchiveBlob(first);
    first[0] = 0;
    expect(blob.type).toBe("application/zip");
    expect(new Uint8Array(await blob.arrayBuffer())[0]).not.toBe(0);
  });

  it("keeps all tools local, offline, free, and non-retaining", () => {
    for (const slug of webAppAssetSlugs) {
      const tool = getTool(slug)!;
      expect(tool).toMatchObject({
        category: "webmaster-seo",
        executionMode: "local",
        privacy: { retention: "none" },
        requiredPlan: "free",
      });
      expect(hasToolCapability(tool, "offline")).toBe(true);
    }

    const manifest = getTool("web-app-manifest-generator")!;
    expect(manifest).toMatchObject({
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
    });
    expect(manifest.workspace.ports).toHaveLength(2);

    for (const slug of [
      "favicon-package-generator",
      "pwa-icon-package-generator",
    ] as const) {
      const tool = getTool(slug)!;
      expect(tool).toMatchObject({
        sensitivity: "secret",
        inputTypes: ["file"],
        outputTypes: ["file"],
        workspace: { ports: [], persistence: "disabled" },
      });
      expect(hasToolCapability(tool, "history")).toBe(false);
    }
  });

  it("keeps the three tools directly connected in the registry", () => {
    for (const slug of webAppAssetSlugs) {
      const related = new Set(getTool(slug)!.relatedTools);
      for (const candidate of webAppAssetSlugs) {
        if (candidate !== slug) expect(related.has(candidate)).toBe(true);
      }
    }
  });
});
