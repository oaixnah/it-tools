import { describe, expect, it } from "vitest";

import { getRelatedTools, getTool, toolCategories } from "../registry";
import { searchTools } from "../search";

const seoMetadataTools = [
  {
    slug: "meta-tag-generator",
    inputFormat: "page title",
    outputFormat: "meta tag html",
    search: { en: "social preview", zh: "规范 URL" },
  },
  {
    slug: "json-ld-workbench",
    inputFormat: "json-ld source",
    outputFormat: "formatted json-ld",
    search: { en: "structured data", zh: "面包屑" },
  },
  {
    slug: "robots-txt-workbench",
    inputFormat: "robots.txt source",
    outputFormat: "normalized robots.txt",
    search: { en: "crawl rules", zh: "抓取规则" },
  },
  {
    slug: "sitemap-workbench",
    inputFormat: "sitemap xml source",
    outputFormat: "normalized sitemap xml",
    search: { en: "Sitemap index", zh: "站点地图" },
  },
] as const;

const seoMetadataSlugs = seoMetadataTools.map(({ slug }) => slug);

describe("SEO metadata module contracts", () => {
  it("keeps the governed bilingual category", () => {
    expect(toolCategories["webmaster-seo"].name).toEqual({
      zh: "站长与 SEO",
      en: "Webmaster & SEO",
    });
  });

  it.each(seoMetadataTools)(
    "keeps $slug local, normal, offline, and text-workspace compatible",
    ({ slug, inputFormat, outputFormat }) => {
      const tool = getTool(slug);

      expect(tool).toMatchObject({
        category: "webmaster-seo",
        executionMode: "local",
        sensitivity: "normal",
        privacy: { retention: "none" },
        inputTypes: ["text"],
        outputTypes: ["text", "file"],
        capabilities: ["offline", "file-output", "history"],
      });
      expect(tool?.workspace.ports).toEqual([
        expect.objectContaining({
          id: "primary-text",
          direction: "input",
          kind: "text",
          format: inputFormat,
          primary: true,
        }),
        expect.objectContaining({
          id: "primary-text-output",
          direction: "output",
          kind: "text",
          format: outputFormat,
          primary: true,
        }),
      ]);
    },
  );

  it("keeps all four tools mutually related", () => {
    for (const slug of seoMetadataSlugs) {
      const tool = getTool(slug);
      expect(tool).toBeDefined();
      if (!tool) throw new Error(`Missing registered tool: ${slug}`);

      expect(getRelatedTools(tool).map((related) => related.slug)).toEqual(
        seoMetadataSlugs.filter((relatedSlug) => relatedSlug !== slug),
      );
    }
  });

  it.each(seoMetadataTools)(
    "keeps $slug discoverable by governed English and Chinese concepts",
    ({ slug, search }) => {
      expect(searchTools(search.en, "en").map((tool) => tool.slug)).toContain(
        slug,
      );
      expect(searchTools(search.zh, "zh").map((tool) => tool.slug)).toContain(
        slug,
      );
    },
  );
});
