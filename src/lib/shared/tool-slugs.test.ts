import { describe, expect, it } from "vitest";

import { isToolSlug, toolSlugs } from "./tool-slugs";

describe("shared tool slug data", () => {
  it("looks up generated slugs and rejects unknown values", () => {
    expect(toolSlugs).toContain("json-formatter");
    expect(new Set(toolSlugs).size).toBe(toolSlugs.length);
    expect(isToolSlug("json-formatter")).toBe(true);
    expect(isToolSlug("not-a-tool")).toBe(false);
    expect(isToolSlug(null)).toBe(false);
  });
});
