import { describe, expect, it } from "vitest";

import { toolRegistry } from "./registry";

describe("toolRegistry icons", () => {
  it("assigns every tool a unique icon", () => {
    const icons = toolRegistry.map((tool) => tool.icon);

    expect(icons.every(Boolean)).toBe(true);
    expect(new Set(icons).size).toBe(toolRegistry.length);
  });

  it("keeps the intended semantic icon mapping", () => {
    expect(
      Object.fromEntries(toolRegistry.map((tool) => [tool.slug, tool.icon])),
    ).toEqual({
      "json-formatter": "braces",
      "data-diff": "git-compare-arrows",
      "yaml-formatter": "file-code",
      "xml-formatter": "code-xml",
      "toml-formatter": "file-cog",
      "ini-formatter": "settings",
      "properties-formatter": "file-key",
      "csv-viewer": "table",
      "tsv-viewer": "columns",
      "json-schema-mock": "file-json",
      "query-transform-lab": "flask",
      "data-structure-generator": "code",
    });
  });
});
