import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  getWorkerManifestEntry,
  listCriticalWorkerUrls,
  listOnDemandWorkerUrls,
  listWorkerSources,
  workerManifest,
  workerManifestByName,
} from "./manifest.mjs";

describe("worker manifest", () => {
  it("declares unique profiles with consistent source-derived URLs", () => {
    const names = workerManifest.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
    expect(Object.keys(workerManifestByName).sort()).toEqual([...names].sort());

    for (const entry of workerManifest) {
      const fileName = entry.source.slice(entry.source.lastIndexOf("/") + 1);
      const name = fileName.slice(0, -".worker.ts".length);

      expect(fileName).toMatch(/^[a-z0-9-]+\.worker\.ts$/);
      expect(entry.url).toBe(`/workers/${name}.worker.js`);
      expect(entry.handler).toBe(name);
      expect(["critical", "on-demand"]).toContain(entry.pwa);
      expect(entry.timeoutMs === null || entry.timeoutMs > 0).toBe(true);
      expect(entry.label.length).toBeGreaterThan(0);
      expect(existsSync(join(process.cwd(), entry.source))).toBe(true);
    }
  });

  it("deduplicates worker sources while validating shared metadata", () => {
    const sources = listWorkerSources();
    const names = sources.map((worker) => worker.name);

    expect(new Set(names).size).toBe(names.length);
    expect(names.sort()).toEqual(
      workerManifest
        .map((entry) =>
          entry.source
            .slice(entry.source.lastIndexOf("/") + 1)
            .slice(0, -".worker.ts".length),
        )
        .filter((name, index, list) => list.indexOf(name) === index)
        .sort(),
    );
    for (const worker of sources) {
      expect(worker.url).toBe(`/workers/${worker.name}.worker.js`);
      expect(worker.source).toBe(`src/workers/${worker.name}.worker.ts`);
    }
  });

  it("lists critical worker URLs in manifest order without duplicates", () => {
    const urls = listCriticalWorkerUrls();
    expect(urls.length).toBeGreaterThan(0);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls).toEqual([
      "/workers/ai-development.worker.js",
      "/workers/barcode.worker.js",
      "/workers/data-transform.worker.js",
      "/workers/encoding.worker.js",
      "/workers/file-inspection.worker.js",
      "/workers/hash-hmac.worker.js",
      "/workers/image-transformation.worker.js",
      "/workers/pdf-pages.worker.js",
      "/workers/tabular.worker.js",
      "/workers/text.worker.js",
    ]);

    const onDemand = listOnDemandWorkerUrls();
    expect(urls.filter((url) => onDemand.includes(url))).toEqual([]);
    expect(new Set([...urls, ...onDemand]).size).toBe(
      listWorkerSources().length,
    );
  });

  it("lists on-demand worker URLs in manifest order without duplicates", () => {
    const urls = listOnDemandWorkerUrls();
    expect(urls.length).toBeGreaterThan(0);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls).toEqual([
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
  });

  it("resolves known profiles and rejects unknown profiles", () => {
    expect(getWorkerManifestEntry("regex")).toMatchObject({
      url: "/workers/regex.worker.js",
      timeoutMs: 2_000,
      label: "Regex",
    });
    expect(() => getWorkerManifestEntry("missing" as never)).toThrowError(
      'Unknown worker profile "missing".',
    );
  });
});
