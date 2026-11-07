import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

import { getTool } from "@/lib/tools/registry";
import { readStrictTextFile, type StrictTextFile } from "./file-import";
import {
  deliberateFileTextSourceFiles,
  strictFileImporterSourceFiles,
  strictFileImportPolicies,
  strictFileImportTools,
  type StrictFileImportPolicyContract,
} from "./strict-file-import-governance";

const repositoryRoot = process.cwd();
const featureRoot = join(repositoryRoot, "src/features/tools");

function featureSources(directory = featureRoot): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return featureSources(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

function repositoryPath(path: string) {
  return relative(repositoryRoot, path).replaceAll("\\", "/");
}

function strictFile(name: string, type: string, text = "valid UTF-8") {
  const bytes = new TextEncoder().encode(text);
  return {
    name,
    type,
    size: bytes.byteLength,
    async arrayBuffer() {
      return bytes.slice().buffer;
    },
  } satisfies StrictTextFile;
}

describe("strict text file import governance", () => {
  it("locks the 31 registered tool and field contracts", () => {
    expect(strictFileImportTools).toHaveLength(31);
    const slugs = strictFileImportTools.map((entry) => entry.toolSlug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const entry of strictFileImportTools) {
      expect(getTool(entry.toolSlug)?.slug).toBe(entry.toolSlug);
      expect(entry.maximumBytes).toBeGreaterThan(0);
      expect(entry.fields.length).toBeGreaterThan(0);
      for (const field of entry.fields) {
        expect(field.field.trim()).not.toBe("");
        expect(field.policies.length).toBeGreaterThan(0);
        for (const policy of field.policies) {
          expect(strictFileImportPolicies[policy]).toBeDefined();
        }
      }
    }
    expect(
      strictFileImportTools
        .filter((entry) => entry.retention === "zero")
        .map((entry) => entry.toolSlug),
    ).toEqual([
      "secret-scanner",
      "personal-data-scanner",
      "text-redactor",
      "svg-sanitizer",
      "svg-formatter-minifier",
      "svg-converter",
    ]);
  });

  it("keeps every declared policy strict about name, MIME, and binary text", async () => {
    for (const [name, declaredPolicy] of Object.entries(
      strictFileImportPolicies,
    )) {
      const policy: StrictFileImportPolicyContract = declaredPolicy;
      const fileName = policy.fileNames?.[0] ?? `input${policy.extensions[0]}`;
      const mimeType = policy.mimeTypes[0];
      await expect(
        readStrictTextFile([strictFile(fileName, mimeType)], policy),
        name,
      ).resolves.toEqual({ ok: true, text: "valid UTF-8" });
      await expect(
        readStrictTextFile([strictFile("input.unsupported", mimeType)], policy),
        name,
      ).resolves.toEqual({ ok: false, error: "UNSUPPORTED_FILE" });
      await expect(
        readStrictTextFile(
          [strictFile(fileName, "application/octet-stream")],
          policy,
        ),
        name,
      ).resolves.toEqual({ ok: false, error: "UNSUPPORTED_FILE" });
      await expect(
        readStrictTextFile(
          [strictFile(fileName, mimeType, "text\0data")],
          policy,
        ),
        name,
      ).resolves.toEqual({ ok: false, error: "BINARY_TEXT" });
    }
  });

  it("locks strict React import adopters and removes the legacy reader", () => {
    const sources = featureSources();
    const strictSources = sources
      .filter((path) => {
        const source = readFileSync(path, "utf8");
        return (
          source.includes("useStrictTextFileImport") ||
          source.includes("readStrictTextFile(") ||
          source.includes("readStructuredDataFile(")
        );
      })
      .map(repositoryPath)
      .sort();
    expect(strictSources).toEqual([...strictFileImporterSourceFiles].sort());
    for (const path of sources) {
      expect(readFileSync(path, "utf8"), repositoryPath(path)).not.toContain(
        "readStrictUtf8ConfigFile",
      );
    }
  });

  it("allows direct File.text only in the three deliberate dual-mode tools", () => {
    const directTextSources = featureSources()
      .filter((path) => readFileSync(path, "utf8").includes(".text()"))
      .map(repositoryPath)
      .sort();
    expect(directTextSources).toEqual(
      [...deliberateFileTextSourceFiles].sort(),
    );
  });
});
