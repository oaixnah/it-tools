import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function toolSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return toolSources(path);
    if (entry.name.includes(".test.")) return [];
    if (!entry.name.endsWith(".ts") && !entry.name.endsWith(".tsx")) return [];
    return [path];
  });
}

describe("tool download consistency", () => {
  it("routes anchor downloads through the shared helper", () => {
    const shared = join(import.meta.dirname, "download-shared.ts");

    for (const path of toolSources(import.meta.dirname)) {
      if (path === shared) continue;
      const source = readFileSync(path, "utf8");
      expect(source, path).not.toMatch(/\.download\s*=/);
    }
  });
});
