import { describe, expect, it } from "vitest";

import { analyzeJsonLd, generateJsonLdTemplate } from "./json-ld";
import type { JsonLdTemplateInput } from "./types";

describe("generateJsonLdTemplate", () => {
  const cases: Array<[JsonLdTemplateInput, string, string]> = [
    [
      {
        version: 1,
        kind: "Article",
        headline: "Unicode 标题 😀",
        author: "Ada",
      },
      "headline",
      "Unicode 标题 😀",
    ],
    [{ version: 1, kind: "Organization", name: "Example" }, "name", "Example"],
    [
      {
        version: 1,
        kind: "LocalBusiness",
        name: "Local shop",
        address: { addressLocality: "Shanghai" },
      },
      "address",
      "PostalAddress",
    ],
    [
      {
        version: 1,
        kind: "Product",
        name: "Keyboard",
        price: "99.00",
        priceCurrency: "usd",
      },
      "offers",
      "USD",
    ],
    [
      {
        version: 1,
        kind: "FAQPage",
        items: [{ question: "Private?", answer: "Yes." }],
      },
      "mainEntity",
      "Question",
    ],
    [
      {
        version: 1,
        kind: "BreadcrumbList",
        items: [
          { name: "Home" },
          { name: "Docs", item: "https://example.com" },
        ],
      },
      "itemListElement",
      '"position": 2',
    ],
  ];

  it.each(cases)(
    "generates deterministic %s output",
    (input, key, expected) => {
      const result = generateJsonLdTemplate(input);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.source).toBe(
        JSON.stringify(result.value.value, null, 2),
      );
      expect(result.value.source).toContain(`"${key}"`);
      expect(result.value.source).toContain(expected);
    },
  );

  it("escapes script-closing sequences in generated source", () => {
    const headline = "</script><script>alert(1)</script>";
    const result = generateJsonLdTemplate({
      version: 1,
      kind: "Article",
      headline,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.source).not.toContain("</script>");
    expect(result.value.source).toContain("\\u003c/script>");
    expect(JSON.parse(result.value.source)).toMatchObject({ headline });
  });

  it("omits empty optional fields and rejects incomplete repeatable inputs", () => {
    const minimal = generateJsonLdTemplate({
      version: 1,
      kind: "Article",
      headline: "  Minimal  ",
      description: " ",
    });
    expect(minimal.ok && minimal.value.value).toEqual({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "Minimal",
    });

    expect(
      generateJsonLdTemplate({ version: 1, kind: "FAQPage", items: [] }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "EMPTY_INPUT", path: "items" }),
    });
    expect(
      generateJsonLdTemplate({
        version: 1,
        kind: "BreadcrumbList",
        items: [{ name: " " }],
      }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "EMPTY_INPUT",
        path: "items[0].name",
      }),
    });
  });
});

describe("analyzeJsonLd", () => {
  it("accepts objects, object arrays, and inherited contexts in @graph", () => {
    const array = analyzeJsonLd(
      JSON.stringify([
        {
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "One",
        },
        {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: "Two",
        },
      ]),
    );
    expect(array.ok && array.value.summary).toEqual({
      errors: 0,
      warnings: 0,
    });

    const graph = analyzeJsonLd(
      JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", name: "Graph org" },
          { "@type": "Article", headline: "Graph article" },
        ],
      }),
    );
    expect(graph.ok && graph.value.preview).toHaveLength(3);
    expect(graph.ok && graph.value.summary).toEqual({
      errors: 0,
      warnings: 0,
    });
    expect(
      graph.ok &&
        graph.value.diagnostics.filter(
          (diagnostic) => diagnostic.code === "MISSING_CONTEXT",
        ),
    ).toEqual([]);
  });

  it("rejects empty, malformed, and non-object JSON roots", () => {
    expect(analyzeJsonLd(" ")).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "EMPTY_INPUT" }),
    });
    const malformed = analyzeJsonLd('{\n  "@type": }');
    expect(malformed).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "INVALID_INPUT",
        location: { line: 2, column: expect.any(Number) },
      }),
    });
    for (const source of ["null", '"text"', "[]", "[{} , 3]"]) {
      expect(analyzeJsonLd(source)).toEqual({
        ok: false,
        error: expect.objectContaining({ code: "INVALID_INPUT" }),
      });
    }
  });

  it("returns stable generic and curated structural diagnostics", () => {
    const result = analyzeJsonLd(
      JSON.stringify({
        "@context": "http://schema.org",
        "@type": "Product",
        image: "/relative.png",
        offers: { "@type": "Offer", price: "-1" },
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.value.diagnostics.map(({ code, severity, path }) => ({
        code,
        severity,
        path,
      })),
    ).toEqual([
      {
        code: "UNRECOGNIZED_CONTEXT",
        severity: "warning",
        path: "$.@context",
      },
      {
        code: "INVALID_URL",
        severity: "error",
        path: "$.image",
      },
      {
        code: "MISSING_REQUIRED_PROPERTY",
        severity: "error",
        path: "$.name",
      },
      {
        code: "INCOMPLETE_OFFER",
        severity: "warning",
        path: "$.offers",
      },
      {
        code: "INVALID_PRICE",
        severity: "error",
        path: "$.offers.price",
      },
    ]);
    expect(result.value.summary).toEqual({ errors: 3, warnings: 2 });
    expect(result.value.report).toContain("Formatted JSON-LD");
  });

  it("diagnoses dates, FAQ entries, breadcrumbs, and unknown types", () => {
    const result = analyzeJsonLd(
      JSON.stringify([
        {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: "A",
          datePublished: "tomorrow",
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [{ "@type": "Question", name: "", acceptedAnswer: {} }],
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [{ "@type": "ListItem", position: 2, name: "Home" }],
        },
        {
          "@context": "https://schema.org",
          "@type": "Event",
          name: "Offline-unknown",
        },
      ]),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.diagnostics.map((item) => item.code)).toEqual([
      "INVALID_DATE",
      "MISSING_REQUIRED_PROPERTY",
      "INVALID_PROPERTY_TYPE",
      "MISSING_REQUIRED_PROPERTY",
      "INVALID_POSITION",
      "UNSUPPORTED_TYPE",
    ]);
  });

  it("handles a large valid document without a worker", () => {
    const source = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: Array.from({ length: 2_000 }, (_, index) => ({
        "@type": "Question",
        name: `Question ${index}`,
        acceptedAnswer: { "@type": "Answer", text: `Answer ${index}` },
      })),
    });
    const result = analyzeJsonLd(source);
    expect(result.ok && result.value.formatted.length).toBeGreaterThan(
      source.length,
    );
    expect(result.ok && result.value.summary).toEqual({
      errors: 0,
      warnings: 0,
    });
  });
});
