import { describe, expect, it } from "vitest";

import { getTool, hasToolCapability } from "@/lib/tools/registry";
import { getHistoryPolicy } from "@/lib/workspace/history-policy";
import { projectConfigToolSlugs } from "./module-contract";
import {
  maximumProjectConfigCustomLines,
  maximumProjectConfigInputBytes,
  maximumProjectConfigLineBytes,
  maximumProjectConfigOutputBytes,
} from "./types";

describe("project configuration module contract", () => {
  it("locks the shared local text resource envelope", () => {
    expect({
      inputBytes: maximumProjectConfigInputBytes,
      outputBytes: maximumProjectConfigOutputBytes,
      customLines: maximumProjectConfigCustomLines,
      lineBytes: maximumProjectConfigLineBytes,
    }).toEqual({
      inputBytes: 64 * 1024,
      outputBytes: 256 * 1024,
      customLines: 500,
      lineBytes: 512,
    });
  });

  it("keeps all four tools local, non-retaining, and explicitly historied", () => {
    for (const slug of projectConfigToolSlugs) {
      const tool = getTool(slug);
      expect(tool).toBeDefined();
      expect(tool).toMatchObject({
        category: "database-devops",
        executionMode: "local",
        sensitivity: "normal",
        privacy: { retention: "none" },
        inputTypes: ["text"],
        outputTypes: ["text", "file"],
        capabilities: ["offline", "file-output", "history"],
        requiredPlan: "free",
      });
      expect(hasToolCapability(tool!, "history")).toBe(true);
      expect(getHistoryPolicy(tool!.sensitivity)).toEqual({
        persistence: "persistent",
        requiresConfirmation: false,
      });
      expect(tool!.workspace.ports).toContainEqual(
        expect.objectContaining({
          direction: "output",
          kind: "text",
          primary: true,
        }),
      );
    }
  });

  it("keeps every project config tool directly related to the other three", () => {
    for (const slug of projectConfigToolSlugs) {
      const related = new Set(getTool(slug)!.relatedTools);
      for (const candidate of projectConfigToolSlugs) {
        if (candidate !== slug) expect(related.has(candidate)).toBe(true);
      }
    }
  });
});
