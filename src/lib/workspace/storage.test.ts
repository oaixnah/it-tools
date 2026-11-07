import { describe, expect, it } from "vitest";

import { toolRegistry } from "@/lib/tools/registry";
import {
  createEmptyWorkspaceState,
  parseWorkspaceState,
  recentToolLimit,
  recordWorkspaceVisit,
  sanitizeWorkspaceState,
  toggleWorkspaceFavorite,
} from "./storage";

describe("workspace storage", () => {
  it("sanitizes favorites and recent visits", () => {
    const state = sanitizeWorkspaceState({
      version: 1,
      favorites: ["json-formatter", "missing", "json-formatter"],
      recent: [
        { slug: "json-formatter", visitedAt: 1 },
        { slug: "json-formatter", visitedAt: 3 },
        { slug: "yaml-formatter", visitedAt: 2 },
        { slug: "missing", visitedAt: 4 },
        { slug: "xml-formatter", visitedAt: Number.NaN },
      ],
    });

    expect(state.favorites).toEqual(["json-formatter"]);
    expect(state.recent).toEqual([
      { slug: "json-formatter", visitedAt: 3 },
      { slug: "yaml-formatter", visitedAt: 2 },
    ]);
  });

  it("rejects malformed and unknown versions", () => {
    expect(parseWorkspaceState("not json")).toEqual(
      createEmptyWorkspaceState(),
    );
    expect(sanitizeWorkspaceState({ version: 2 })).toEqual(
      createEmptyWorkspaceState(),
    );
  });

  it("toggles favorites and keeps the most recent unique visits", () => {
    let state = createEmptyWorkspaceState();
    state = toggleWorkspaceFavorite(state, "json-formatter");
    state = toggleWorkspaceFavorite(state, "yaml-formatter");
    state = toggleWorkspaceFavorite(state, "json-formatter");
    expect(state.favorites).toEqual(["yaml-formatter"]);

    for (const [index, tool] of toolRegistry.entries()) {
      state = recordWorkspaceVisit(state, tool.slug, index);
    }
    state = recordWorkspaceVisit(state, "json-formatter", 100);

    expect(state.recent).toHaveLength(recentToolLimit);
    expect(state.recent[0]).toEqual({
      slug: "json-formatter",
      visitedAt: 100,
    });
    expect(new Set(state.recent.map((item) => item.slug)).size).toBe(
      recentToolLimit,
    );
  });
});
