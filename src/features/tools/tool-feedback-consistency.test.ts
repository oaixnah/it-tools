import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    if (entry.name.includes(".test.")) return [];
    if (!entry.name.endsWith(".ts") && !entry.name.endsWith(".tsx")) return [];
    return [path];
  });
}

describe("tool feedback consistency", () => {
  const shared = join(import.meta.dirname, "tool-feedback-shared.tsx");

  it("routes alert semantics through the shared component", () => {
    for (const path of sourceFiles(import.meta.dirname)) {
      if (path === shared) continue;
      const source = readFileSync(path, "utf8");
      expect(source, path).not.toMatch(/role="alert"/);
    }
  });

  it("routes result cards through the shared component", () => {
    for (const path of sourceFiles(import.meta.dirname)) {
      if (path === shared) continue;
      const source = readFileSync(path, "utf8");
      expect(source, path).not.toMatch(/<Card\b[^>]*aria-live="polite"/);
    }
  });

  it("routes empty result states through the shared component", () => {
    for (const path of sourceFiles(import.meta.dirname)) {
      if (path === shared) continue;
      const source = readFileSync(path, "utf8");
      expect(source, path).not.toMatch(
        /flex min-h-(?:56|64|72|80) flex-col items-center justify-center/,
      );
    }
  });
});
