import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import { toolRenderers } from "@/features/tools/tool-renderer";
import { pwaOnDemandAssets } from "@/lib/pwa/config";
import {
  listOnDemandWorkerUrls,
  listWorkerSources,
  workerManifest,
} from "@/lib/workers/manifest.mjs";
import { toolIconNames } from "./icons";
import { homeTaskGroups } from "./launcher-groups";
import { toolRegistry } from "./registry";

const repositoryRoot = process.cwd();
const featureRoot = join(repositoryRoot, "src/features/tools");
const workerRoot = join(repositoryRoot, "src/workers");
const sharedFeatureDirectories = new Set([
  "data-format",
  "delimited-data",
  "encoding",
  "file-batch-workbench",
  "sensitive-data-scanner",
  "text",
]);

function difference(left: Iterable<string>, right: Iterable<string>) {
  const rightSet = new Set(right);
  return [...left].filter((value) => !rightSet.has(value)).sort();
}

function parseSource(path: string, scriptKind = ts.ScriptKind.TS) {
  return ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    scriptKind,
  );
}

function objectLiteralKeys(path: string, variableName: string) {
  const file = parseSource(path, ts.ScriptKind.TSX);
  let keys: string[] = [];

  function visit(node: ts.Node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === variableName &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      keys = node.initializer.properties.flatMap((property) => {
        if (!ts.isPropertyAssignment(property)) return [];
        const name = property.name;
        return ts.isIdentifier(name) || ts.isStringLiteral(name)
          ? [name.text]
          : [];
      });
    }
    node.forEachChild(visit);
  }

  visit(file);
  return keys.sort();
}

function registeredWorkerSources() {
  return readdirSync(workerRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".worker.ts"))
    .map((entry) => entry.name.slice(0, -".worker.ts".length))
    .sort();
}

function registeredHandlers(source: string) {
  const path = join(repositoryRoot, source);
  const text = readFileSync(path, "utf8");
  return [...text.matchAll(/registerWorkerHandler\(\s*["']([^"']+)["']/g)]
    .map((match) => match[1])
    .sort();
}

describe("tool registration consistency", () => {
  const slugs = toolRegistry.map((tool) => tool.slug).sort();

  it("keeps registry, renderer, and feature directories aligned", () => {
    expect(slugs.length).toBeGreaterThan(0);
    expect(Object.keys(toolRenderers).sort()).toEqual(slugs);

    const featureDirectories = readdirSync(featureRoot, {
      withFileTypes: true,
    })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    const registered = new Set(slugs);

    expect(difference(featureDirectories, registered)).toEqual(
      [...sharedFeatureDirectories].sort(),
    );
    expect(difference(slugs, featureDirectories)).toEqual([]);
  });

  it("keeps registry icons and the icon component map complete", () => {
    const componentIcons = objectLiteralKeys(
      join(repositoryRoot, "src/components/layout/tool-icon.tsx"),
      "iconComponents",
    );
    const iconNames = [...toolIconNames].sort();

    expect(componentIcons.length).toBeGreaterThan(0);
    expect(componentIcons).toEqual(iconNames);
    expect(
      difference(
        toolRegistry.map((tool) => tool.icon),
        componentIcons,
      ),
    ).toEqual([]);
  });

  it("keeps worker sources, runtime manifest, handlers, and PWA assets aligned", () => {
    const sources = registeredWorkerSources();
    const manifestSources = listWorkerSources();
    const manifestNames = manifestSources.map((worker) => worker.name).sort();
    const pwaWorkers = pwaOnDemandAssets.filter(
      (url) => url.startsWith("/workers/") && url.endsWith(".worker.js"),
    );

    expect(sources.length).toBeGreaterThan(0);
    expect(manifestNames).toEqual(sources);

    for (const entry of workerManifest) {
      const fileName = entry.source.slice(entry.source.lastIndexOf("/") + 1);
      const name = fileName.slice(0, -".worker.ts".length);

      expect(entry.url).toBe(`/workers/${name}.worker.js`);
      expect(["critical", "on-demand"]).toContain(entry.pwa);
      expect(entry.timeoutMs === null || entry.timeoutMs > 0).toBe(true);
      expect(entry.label.length).toBeGreaterThan(0);
    }

    for (const worker of manifestSources) {
      const expectedHandlers = [
        ...new Set(
          workerManifest
            .filter((entry) => entry.source === worker.source)
            .map((entry) => entry.handler),
        ),
      ].sort();

      expect(registeredHandlers(worker.source)).toEqual(expectedHandlers);
    }

    expect(pwaWorkers).toEqual([...listOnDemandWorkerUrls()]);
    expect(
      difference(
        pwaWorkers,
        manifestSources.map((worker) => worker.url),
      ),
    ).toEqual([]);
    expect(
      difference(
        listOnDemandWorkerUrls(),
        manifestSources
          .filter((worker) => worker.pwa === "on-demand")
          .map((worker) => worker.url),
      ),
    ).toEqual([]);
  });

  it("keeps home task groups aligned with registered tools", () => {
    const groupTools = homeTaskGroups.flatMap((group) => [...group.tools]);

    expect(groupTools.length).toBeGreaterThan(0);
    expect([...new Set(groupTools)]).toEqual(groupTools);
    expect(difference(groupTools, slugs)).toEqual([]);
  });
});
