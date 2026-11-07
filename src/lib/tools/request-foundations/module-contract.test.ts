import { describe, expect, it } from "vitest";

import { getRelatedTools, getTool } from "../registry";
import { searchTools } from "../search";

const requestFoundationTools = [
  {
    slug: "url-inspector",
    inputFormat: "absolute http url",
    outputFormat: "url inspection report",
    search: { en: "request target", zh: "网址" },
  },
  {
    slug: "http-request-builder",
    inputFormat: "structured http request",
    outputFormat: "http request text",
    search: { en: "request builder", zh: "请求构建" },
  },
  {
    slug: "curl-request-converter",
    inputFormat: "curl request command",
    outputFormat: "normalized curl request",
    search: { en: "curl request converter", zh: "cURL 请求转换" },
  },
  {
    slug: "request-code-generator",
    inputFormat: "structured http request",
    outputFormat: "request code",
    search: { en: "Java HttpClient", zh: "请求代码" },
  },
] as const;

const requestFoundationSlugs = requestFoundationTools.map(({ slug }) => slug);

describe("URL and request foundations module contracts", () => {
  it.each(requestFoundationTools)(
    "keeps $slug local, secret, offline, and text-workspace compatible",
    ({ slug, inputFormat, outputFormat }) => {
      const tool = getTool(slug);

      expect(tool).toMatchObject({
        category: "web-api",
        executionMode: "local",
        sensitivity: "secret",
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
    for (const slug of requestFoundationSlugs) {
      const tool = getTool(slug);
      expect(tool).toBeDefined();
      if (!tool) throw new Error(`Missing registered tool: ${slug}`);

      const relatedSlugs = getRelatedTools(tool).map((related) => related.slug);
      expect(relatedSlugs).toHaveLength(requestFoundationSlugs.length - 1);
      expect(relatedSlugs).toEqual(
        expect.arrayContaining(
          requestFoundationSlugs.filter((relatedSlug) => relatedSlug !== slug),
        ),
      );
    }
  });

  it.each(requestFoundationTools)(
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
