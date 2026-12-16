import { describe, expect, it } from "vitest";

import { getTool } from "../registry";

describe("data-conversion registry entries", () => {
  it.each([
    "json-formatter",
    "yaml-formatter",
    "xml-formatter",
    "toml-formatter",
    "ini-formatter",
    "properties-formatter",
  ] as const)("registers %s with local file import", (slug) => {
    const tool = getTool(slug)!;
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.capabilities).toContain("file-input");
    expect(tool.privacy).toEqual({ retention: "none" });
  });
});
