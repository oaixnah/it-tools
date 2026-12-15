import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import { toolRenderers } from "@/features/tools/tool-renderer";
import { pwaOnDemandAssets } from "@/lib/pwa/config";
import { toolRegistry } from "./registry";

const repositoryRoot = process.cwd();
const featureRoot = join(repositoryRoot, "src/features/tools");
const workerRoot = join(repositoryRoot, "src/workers");
const sharedFeatureDirectories = new Set([
  "data-format",
  "delimited-data",
  "encoding",
  "sensitive-data-scanner",
  "text",
]);

function repositoryPath(path: string) {
  return relative(repositoryRoot, path).replaceAll("\\", "/");
}

function sourceFiles(directory = join(repositoryRoot, "src")): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    if (entry.name.includes(".test.")) return [];
    return entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")
      ? [path]
      : [];
  });
}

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

function unionStringLiterals(path: string, typeName: string) {
  const file = parseSource(path);
  let values: string[] = [];

  file.forEachChild((node) => {
    if (
      ts.isTypeAliasDeclaration(node) &&
      node.name.text === typeName &&
      ts.isUnionTypeNode(node.type)
    ) {
      values = node.type.types.flatMap((type) =>
        ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal)
          ? [type.literal.text]
          : [],
      );
    }
  });

  return values.sort();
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

function unwrapExpression(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isParenthesizedExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function homeTaskGroupTools() {
  const file = parseSource(
    join(repositoryRoot, "src/components/layout/tool-launcher.tsx"),
    ts.ScriptKind.TSX,
  );
  const tools: string[] = [];

  function visit(node: ts.Node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "homeTaskGroups" &&
      node.initializer
    ) {
      const initializer = unwrapExpression(node.initializer);
      if (!ts.isArrayLiteralExpression(initializer)) {
        node.forEachChild(visit);
        return;
      }
      for (const group of initializer.elements) {
        if (!ts.isObjectLiteralExpression(group)) continue;
        for (const property of group.properties) {
          if (
            ts.isPropertyAssignment(property) &&
            ts.isIdentifier(property.name) &&
            property.name.text === "tools" &&
            ts.isArrayLiteralExpression(property.initializer)
          ) {
            for (const tool of property.initializer.elements) {
              if (ts.isStringLiteral(tool)) tools.push(tool.text);
            }
          }
        }
      }
    }
    node.forEachChild(visit);
  }

  visit(file);
  return tools;
}

function registeredWorkerSources() {
  return readdirSync(workerRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".worker.ts"))
    .map((entry) => entry.name.slice(0, -".ts".length))
    .sort();
}

function referencedWorkers() {
  const references = new Set<string>();

  for (const path of sourceFiles()) {
    if (repositoryPath(path).startsWith("src/lib/pwa/")) continue;

    const source = readFileSync(path, "utf8");
    for (const match of source.matchAll(
      /["']\/workers\/([a-z0-9.-]+\.worker\.js)["']/g,
    )) {
      references.add(match[1].slice(0, -".js".length));
    }
  }

  return [...references].sort();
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
    const iconNames = unionStringLiterals(
      join(repositoryRoot, "src/lib/tools/types.ts"),
      "ToolIconName",
    );

    expect(componentIcons.length).toBeGreaterThan(0);
    expect(componentIcons).toEqual(iconNames);
    expect(
      difference(
        toolRegistry.map((tool) => tool.icon),
        componentIcons,
      ),
    ).toEqual([]);
  });

  it("keeps worker sources, runtime references, and PWA assets aligned", () => {
    const sources = registeredWorkerSources();
    const references = referencedWorkers();
    const pwaWorkers = pwaOnDemandAssets
      .filter(
        (url) => url.startsWith("/workers/") && url.endsWith(".worker.js"),
      )
      .map((url) => url.slice("/workers/".length, -".js".length))
      .sort();

    expect(sources.length).toBeGreaterThan(0);
    expect(references.length).toBeGreaterThan(0);
    expect(references).toEqual(sources);
    expect(difference(pwaWorkers, sources)).toEqual([]);
  });

  it("keeps home task groups aligned with registered tools", () => {
    const groupTools = homeTaskGroupTools();

    expect(groupTools.length).toBeGreaterThan(0);
    expect([...new Set(groupTools)]).toEqual(groupTools);
    expect(difference(groupTools, slugs)).toEqual([]);
  });
});
