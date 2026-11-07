import { describe, expect, it } from "vitest";

import {
  generateMetaTags,
  metaDescriptionRecommendedLength,
  metaTitleRecommendedLength,
} from "./transform";
import type { MetaTagInput } from "./types";

function input(patch: Partial<MetaTagInput> = {}): MetaTagInput {
  return {
    version: 1,
    title: "Example page",
    pageType: "website",
    twitterCard: "summary_large_image",
    ...patch,
  };
}

describe("generateMetaTags", () => {
  it("generates the complete deterministic tag set", () => {
    const result = generateMetaTags(
      input({
        description: "A useful page",
        canonicalUrl: "https://example.com/docs",
        siteName: "Example",
        pageType: "article",
        language: "en_US",
        imageUrl: "https://example.com/card.png",
        twitterCard: "summary",
        twitterAccount: "example",
      }),
    );

    expect(result).toEqual({
      ok: true,
      value: expect.objectContaining({
        input: expect.objectContaining({
          canonicalUrl: "https://example.com/docs",
          imageUrl: "https://example.com/card.png",
          twitterAccount: "@example",
        }),
        summary: { errors: 0, warnings: 0 },
      }),
    });
    if (!result.ok) return;
    expect(result.value.html.split("\n")).toEqual([
      "<title>Example page</title>",
      '<meta name="description" content="A useful page">',
      '<link rel="canonical" href="https://example.com/docs">',
      '<meta property="og:title" content="Example page">',
      '<meta property="og:description" content="A useful page">',
      '<meta property="og:url" content="https://example.com/docs">',
      '<meta property="og:site_name" content="Example">',
      '<meta property="og:type" content="article">',
      '<meta property="og:locale" content="en_US">',
      '<meta property="og:image" content="https://example.com/card.png">',
      '<meta name="twitter:card" content="summary">',
      '<meta name="twitter:title" content="Example page">',
      '<meta name="twitter:description" content="A useful page">',
      '<meta name="twitter:image" content="https://example.com/card.png">',
      '<meta name="twitter:site" content="@example">',
    ]);
    expect(result.value.report).toContain("Generated HTML");
  });

  it("supports title-only output and omits empty optional tags", () => {
    const result = generateMetaTags(input({ title: " Minimal " }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.input.title).toBe("Minimal");
    expect(result.value.html).toBe(
      [
        "<title>Minimal</title>",
        '<meta property="og:title" content="Minimal">',
        '<meta property="og:type" content="website">',
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="twitter:title" content="Minimal">',
      ].join("\n"),
    );
  });

  it("rejects an empty title and invalid absolute HTTP URLs", () => {
    expect(generateMetaTags(input({ title: "  " }))).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "EMPTY_INPUT",
        path: "title",
      }),
    });
    expect(generateMetaTags(input({ canonicalUrl: "/relative" }))).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "INVALID_INPUT",
        path: "canonicalUrl",
      }),
    });
    expect(
      generateMetaTags(input({ imageUrl: "data:image/png;base64,x" })),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "INVALID_INPUT",
        path: "imageUrl",
      }),
    });
  });

  it("escapes all HTML-significant characters", () => {
    const result = generateMetaTags(
      input({
        title: `A & <B> "C" 'D'`,
        description: `& < > " '`,
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.html).toContain(
      "<title>A &amp; &lt;B&gt; &quot;C&quot; &#39;D&#39;</title>",
    );
    expect(result.value.html).toContain(
      'content="&amp; &lt; &gt; &quot; &#39;"',
    );
  });

  it("uses Unicode code points for versioned 60/160 heuristics", () => {
    const atBoundary = generateMetaTags(
      input({
        title: "😀".repeat(metaTitleRecommendedLength),
        description: "界".repeat(metaDescriptionRecommendedLength),
      }),
    );
    expect(atBoundary.ok && atBoundary.value.diagnostics).toEqual([]);

    const overBoundary = generateMetaTags(
      input({
        title: "😀".repeat(metaTitleRecommendedLength + 1),
        description: "界".repeat(metaDescriptionRecommendedLength + 1),
      }),
    );
    expect(overBoundary.ok && overBoundary.value.diagnostics).toEqual([
      expect.objectContaining({
        code: "TITLE_OVER_RECOMMENDED_LENGTH",
        path: "title",
      }),
      expect.objectContaining({
        code: "DESCRIPTION_OVER_RECOMMENDED_LENGTH",
        path: "description",
      }),
    ]);
    expect(overBoundary.ok && overBoundary.value.summary).toEqual({
      errors: 0,
      warnings: 2,
    });
  });

  it("normalizes one Twitter at-sign and rejects unsupported choices", () => {
    const account = generateMetaTags(input({ twitterAccount: "@@@example" }));
    expect(account.ok && account.value.input.twitterAccount).toBe("@example");
    expect(
      generateMetaTags(
        input({ pageType: "profile" as MetaTagInput["pageType"] }),
      ),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "UNSUPPORTED_VALUE",
        path: "pageType",
      }),
    });
  });
});
