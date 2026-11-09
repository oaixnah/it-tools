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

describe("clipboard consistency", () => {
  it("routes clipboard writes through the shared helper", () => {
    const shared = join(import.meta.dirname, "clipboard.ts");

    for (const path of sourceFiles(join(import.meta.dirname, ".."))) {
      if (path === shared) continue;
      const source = readFileSync(path, "utf8");
      expect(source, path).not.toMatch(/\.clipboard\s*\??\.\s*writeText/);
    }
  });
});
