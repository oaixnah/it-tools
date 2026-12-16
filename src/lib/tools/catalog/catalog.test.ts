import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { contentRecommendationKinds } from "../content-recommendation";
import {
  getTool,
  hasToolCapability,
  isToolSlug,
  toolCategories,
  toolRegistry,
} from "../registry";
import { offlineToolSlugs } from "./index";
import { toolPrivacyVariants } from "./privacy";
import {
  contentRecommendationTools,
  sensitiveJsonRecommendationTools,
} from "./recommendation-tools";

const slugManifest = JSON.parse(
  readFileSync(
    join(process.cwd(), "src/lib/shared/generated/tool-slugs.json"),
    "utf8",
  ),
) as string[];

describe("tool catalog invariants", () => {
  it("keeps the read-only slug manifest aligned with registry order", () => {
    expect(slugManifest).toEqual(toolRegistry.map((tool) => tool.slug));
    expect(new Set(slugManifest).size).toBe(slugManifest.length);
  });

  it("keeps the category order and memberships aligned", () => {
    expect(Object.keys(toolCategories)).toEqual([
      "data-conversion",
      "text-code",
      "encoding-decoding",
      "generators-cryptography",
      "date-number-calculation",
      "web-api",
      "network-security",
      "database-devops",
      "webmaster-seo",
      "qr-barcode",
      "image-design",
      "pdf-documents-files",
      "ai-development",
    ]);

    const registeredCategories = new Set(
      toolRegistry.map((tool) => tool.category),
    );
    expect([...registeredCategories].sort()).toEqual(
      Object.keys(toolCategories).sort(),
    );
  });

  it("keeps privacy variants explicit and registered", () => {
    expect(Object.keys(toolPrivacyVariants).sort()).toEqual([
      "csr-generator",
      "key-pair-workbench",
      "self-signed-certificate-generator",
    ]);
    for (const slug of Object.keys(toolPrivacyVariants)) {
      expect(isToolSlug(slug)).toBe(true);
      expect(getTool(slug)).toBeDefined();
    }
  });

  it("keeps recommendation mappings keyed and registered", () => {
    expect(Object.keys(contentRecommendationTools).sort()).toEqual(
      [...contentRecommendationKinds].sort(),
    );
    for (const slugs of Object.values(contentRecommendationTools)) {
      for (const slug of slugs) {
        expect(isToolSlug(slug)).toBe(true);
      }
    }
    for (const slug of sensitiveJsonRecommendationTools) {
      expect(isToolSlug(slug)).toBe(true);
    }
  });

  it("derives offline tool slugs from tool capabilities", () => {
    expect(offlineToolSlugs).toEqual(
      toolRegistry
        .filter((tool) => hasToolCapability(tool, "offline"))
        .map((tool) => tool.slug),
    );
    expect(offlineToolSlugs.length).toBeGreaterThan(0);
    expect(offlineToolSlugs.every((slug) => isToolSlug(slug))).toBe(true);
  });
});
