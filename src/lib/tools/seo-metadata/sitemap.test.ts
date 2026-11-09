import { describe, expect, it } from "vitest";

import {
  analyzeSitemap,
  generateSitemap,
  maximumSitemapBytes,
  maximumSitemapEntries,
  maximumSitemapSourceBytes,
  sitemapNamespace,
} from "./sitemap";

describe("generateSitemap", () => {
  it("generates deterministic URL sitemaps with escaped core fields", () => {
    const result = generateSitemap({
      version: 1,
      kind: "urlset",
      entries: [
        {
          loc: "https://example.com/a?x=1&y=two",
          lastmod: "2026-07-29",
          changefreq: "weekly",
          priority: "0.8",
        },
      ],
    });
    expect(result.ok && result.value.source).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        `<urlset xmlns="${sitemapNamespace}">`,
        "  <url>",
        "    <loc>https://example.com/a?x=1&amp;y=two</loc>",
        "    <lastmod>2026-07-29</lastmod>",
        "    <changefreq>weekly</changefreq>",
        "    <priority>0.8</priority>",
        "  </url>",
        "</urlset>",
        "",
      ].join("\n"),
    );
  });

  it("generates sitemap indexes and validates generation contracts", () => {
    const valid = generateSitemap({
      version: 1,
      kind: "index",
      entries: [
        {
          loc: "https://cdn.example.com/sitemap-1.xml",
          lastmod: "2026-07-29T10:15:30+08:00",
        },
      ],
    });
    expect(valid.ok && valid.value.source).toContain("<sitemapindex");
    expect(valid.ok && valid.value.source).toContain("<sitemap>");

    expect(
      generateSitemap({ version: 1, kind: "urlset", entries: [] }),
    ).toMatchObject({ ok: false, error: { code: "EMPTY_INPUT" } });
    expect(
      generateSitemap({
        version: 1,
        kind: "urlset",
        entries: [
          { loc: "https://example.com/" },
          { loc: "https://other.example/" },
        ],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "entries[1].loc" },
    });
    expect(
      generateSitemap({
        version: 1,
        kind: "index",
        entries: Array.from(
          { length: maximumSitemapEntries + 1 },
          (_, index) => ({ loc: `https://example.com/${index}.xml` }),
        ),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "entries" },
    });
    expect(
      generateSitemap({
        version: 1,
        kind: "urlset",
        entries: [
          {
            loc: "/relative",
            lastmod: "2026-02-30",
            changefreq: "sometimes" as "weekly",
            priority: "1.2",
          },
        ],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "entries[0].loc" },
    });
  });

  it("rejects generated documents over the 50 MiB protocol limit", () => {
    const suffix = "a".repeat(1_900);
    const entries = Array.from({ length: 28_000 }, (_, index) => ({
      loc: `https://example.com/${index}?value=${suffix}`,
    }));
    const estimatedPayload = entries.reduce(
      (bytes, entry) => bytes + entry.loc.length,
      0,
    );
    expect(estimatedPayload).toBeGreaterThan(maximumSitemapBytes);
    expect(
      generateSitemap({ version: 1, kind: "urlset", entries }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "entries" },
    });
  });
});

describe("analyzeSitemap", () => {
  it("parses and normalizes both document types", () => {
    const urlset = analyzeSitemap(
      `<?xml version="1.0"?><urlset xmlns="${sitemapNamespace}"><url><priority>1.0</priority><loc>https://example.com/</loc><lastmod>2024-02-29</lastmod><changefreq>daily</changefreq></url></urlset>`,
    );
    expect(urlset.ok).toBe(true);
    if (!urlset.ok) return;
    expect(urlset.value).toMatchObject({
      kind: "urlset",
      entries: [
        {
          loc: "https://example.com/",
          lastmod: "2024-02-29",
          changefreq: "daily",
          priority: "1.0",
        },
      ],
      summary: { errors: 0, warnings: 0 },
      counts: { entries: 1, extensions: 0 },
    });
    expect(urlset.value.formatted.indexOf("<loc>")).toBeLessThan(
      urlset.value.formatted.indexOf("<priority>"),
    );

    const index = analyzeSitemap(
      `<sitemapindex xmlns="${sitemapNamespace}"><sitemap><loc>https://example.com/one.xml</loc></sitemap></sitemapindex>`,
    );
    expect(index.ok && index.value.kind).toBe("index");
  });

  it("decodes XML entities in locations and escapes them once when formatting", () => {
    const result = analyzeSitemap(
      `<urlset xmlns="${sitemapNamespace}"><url><loc>https://example.com/search?a=1&amp;b=2</loc></url></urlset>`,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.entries[0]?.loc).toBe(
      "https://example.com/search?a=1&b=2",
    );
    expect(result.value.formatted).toContain(
      "<loc>https://example.com/search?a=1&amp;b=2</loc>",
    );
    expect(result.value.formatted).not.toContain("&amp;amp;");
  });

  it("returns stable structural and value diagnostics", () => {
    const result = analyzeSitemap(
      `<urlset xmlns="${sitemapNamespace}">` +
        "<url><loc>https://example.com/a</loc><loc>https://example.com/a</loc><lastmod>2025-02-29</lastmod><changefreq>often</changefreq><priority>-1</priority><unknown>x</unknown></url>" +
        "<url><loc>https://other.example/b</loc></url>" +
        "<url><loc>https://example.com/a</loc></url>" +
        "</urlset>",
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
        code: "UNKNOWN_CORE_ELEMENT",
        severity: "error",
        path: "entries[0].unknown",
      },
      {
        code: "DUPLICATE_ELEMENT",
        severity: "error",
        path: "entries[0].loc",
      },
      {
        code: "INVALID_LASTMOD",
        severity: "error",
        path: "entries[0].lastmod",
      },
      {
        code: "INVALID_CHANGEFREQ",
        severity: "error",
        path: "entries[0].changefreq",
      },
      {
        code: "INVALID_PRIORITY",
        severity: "error",
        path: "entries[0].priority",
      },
      {
        code: "MIXED_HOSTS",
        severity: "error",
        path: "entries[1].loc",
      },
      {
        code: "DUPLICATE_LOCATION",
        severity: "warning",
        path: "entries[2].loc",
      },
    ]);
  });

  it("preserves namespaced extensions and rejects unsafe or malformed XML", () => {
    const extended = analyzeSitemap(
      `<urlset xmlns="${sitemapNamespace}" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"><url><loc>https://example.com/</loc><image:image><image:loc>https://example.com/image.jpg</image:loc></image:image></url></urlset>`,
    );
    expect(extended.ok).toBe(true);
    if (extended.ok) {
      expect(extended.value.counts.extensions).toBe(1);
      expect(extended.value.formatted).toContain("<image:image>");
      expect(extended.value.formatted).toContain("<image:loc>");
    }
    expect(
      analyzeSitemap(
        `<!DOCTYPE urlset [<!ENTITY x "value">]><urlset xmlns="${sitemapNamespace}">&x;</urlset>`,
      ),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    expect(analyzeSitemap("<urlset><url></urlset>")).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", location: expect.any(Object) },
    });
  });

  it("rejects roots, namespaces, empty input, and local safety limits", () => {
    expect(analyzeSitemap(" ")).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT" },
    });
    expect(analyzeSitemap("<rss />")).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE" },
    });
    expect(analyzeSitemap("<urlset />")).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "urlset.@xmlns" },
    });
    expect(
      analyzeSitemap("x".repeat(maximumSitemapSourceBytes + 1)),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
  });
});
