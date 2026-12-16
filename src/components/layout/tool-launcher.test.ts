import { describe, expect, it } from "vitest";

import { toolRegistry } from "@/lib/tools/registry";
import { homeTaskGroups } from "@/lib/tools/launcher-groups";

describe("home task groups", () => {
  it("exposes six bilingual, non-duplicated groups with registered tools", () => {
    expect(homeTaskGroups).toHaveLength(6);
    const slugs = homeTaskGroups.flatMap((group) => [...group.tools]);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toHaveLength(18);

    for (const group of homeTaskGroups) {
      expect(group.title.zh).not.toBe("");
      expect(group.title.en).not.toBe("");
      expect(group.description.zh).not.toBe("");
      expect(group.description.en).not.toBe("");
      for (const slug of group.tools) {
        expect(toolRegistry.some((tool) => tool.slug === slug)).toBe(true);
      }
    }
  });
});
