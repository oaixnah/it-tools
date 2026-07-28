import { describe, expect, it } from "vitest";

import {
  analyzeRobotsTxt,
  generateRobotsTxt,
  maximumRobotsTxtBytes,
} from "./robots-txt";

describe("generateRobotsTxt", () => {
  it("generates deterministic groups and absolute sitemaps", () => {
    const result = generateRobotsTxt({
      version: 1,
      groups: [
        {
          userAgents: ["*", "ExampleBot"],
          rules: [
            { directive: "disallow", value: " /private/ " },
            { directive: "allow", value: "/private/public.html" },
          ],
        },
        {
          userAgents: ["ArchiveBot"],
          rules: [{ directive: "disallow", value: "/" }],
        },
      ],
      sitemaps: ["https://example.com/sitemap.xml"],
    });
    expect(result.ok && result.value.source).toBe(
      [
        "User-agent: *",
        "User-agent: ExampleBot",
        "Disallow: /private/",
        "Allow: /private/public.html",
        "",
        "User-agent: ArchiveBot",
        "Disallow: /",
        "",
        "Sitemap: https://example.com/sitemap.xml",
        "",
      ].join("\n"),
    );
  });

  it("rejects missing groups, invalid agents, directives, and sitemaps", () => {
    expect(generateRobotsTxt({ version: 1, groups: [], sitemaps: [] })).toEqual(
      {
        ok: false,
        error: expect.objectContaining({ code: "EMPTY_INPUT", path: "groups" }),
      },
    );
    expect(
      generateRobotsTxt({
        version: 1,
        groups: [{ userAgents: ["Bad Bot"], rules: [] }],
        sitemaps: [],
      }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "INVALID_INPUT",
        path: "groups[0].userAgents[0]",
      }),
    });
    expect(
      generateRobotsTxt({
        version: 1,
        groups: [
          {
            userAgents: ["*"],
            rules: [{ directive: "visit" as "allow", value: "/" }],
          },
        ],
        sitemaps: [],
      }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "UNSUPPORTED_VALUE" }),
    });
    expect(
      generateRobotsTxt({
        version: 1,
        groups: [{ userAgents: ["*"], rules: [] }],
        sitemaps: ["/sitemap.xml"],
      }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "INVALID_INPUT",
        path: "sitemaps[0]",
      }),
    });
  });
});

describe("analyzeRobotsTxt", () => {
  it.each(["\n", "\r\n", "\r"])(
    "parses groups, comments, casing, extensions, and %j line endings",
    (newline) => {
      const result = analyzeRobotsTxt(
        [
          "user-AGENT : * # everyone",
          "Disallow:/private/",
          "ALLOW: /private/public.html",
          "Crawl-delay: 2",
          "Host: example.com",
          "X-Custom: retained",
          "SITEMAP: https://example.com/sitemap.xml",
        ].join(newline),
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.counts).toEqual({
        groups: 1,
        userAgents: 1,
        rules: 2,
        sitemaps: 1,
        extensions: 2,
      });
      expect(result.value.formatted).toContain("User-agent: *\n");
      expect(result.value.formatted).toContain("Crawl-delay: 2\n");
      expect(result.value.formatted).toContain("X-Custom: retained\n");
      expect(result.value.diagnostics.map((item) => item.code)).toEqual([
        "NONSTANDARD_DIRECTIVE",
        "NONSTANDARD_DIRECTIVE",
        "UNKNOWN_DIRECTIVE",
      ]);
    },
  );

  it("keeps consecutive agents together and starts a group after rules", () => {
    const result = analyzeRobotsTxt(
      [
        "User-agent: FooBot",
        "User-agent: BarBot",
        "Disallow: /one",
        "Sitemap: https://example.com/sitemap.xml",
        "User-agent: FooBot",
        "Allow: /two",
      ].join("\n"),
    );
    expect(result.ok && result.value.groups).toMatchObject([
      {
        userAgents: ["FooBot", "BarBot"],
        rules: [{ directive: "disallow", value: "/one" }],
      },
      {
        userAgents: ["FooBot"],
        rules: [{ directive: "allow", value: "/two" }],
      },
    ]);
  });

  it("returns stable line diagnostics followed by group diagnostics", () => {
    const result = analyzeRobotsTxt(
      [
        "Disallow: /outside",
        "broken",
        "User-agent:",
        "Allow: relative path",
        "Disallow:",
        "Disallow:",
        "User-agent: *",
        "Disallow: /",
        "Sitemap: javascript:alert(1)",
      ].join("\n"),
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
        code: "RULE_OUTSIDE_GROUP",
        severity: "warning",
        path: "line:1",
      },
      { code: "MALFORMED_RECORD", severity: "error", path: "line:2" },
      { code: "EMPTY_USER_AGENT", severity: "error", path: "line:3" },
      {
        code: "INVALID_RULE_PATTERN",
        severity: "error",
        path: "line:4",
      },
      { code: "EMPTY_RULE", severity: "warning", path: "line:5" },
      { code: "EMPTY_RULE", severity: "warning", path: "line:6" },
      {
        code: "INVALID_SITEMAP_URL",
        severity: "error",
        path: "line:9",
      },
      { code: "DUPLICATE_RULE", severity: "warning", path: "line:6" },
      {
        code: "ALL_CRAWLERS_BLOCKED",
        severity: "warning",
        path: "groups[1]",
      },
    ]);
    expect(result.value.summary).toEqual({ errors: 4, warnings: 5 });
  });

  it("warns for empty groups and preserves wildcard patterns", () => {
    const result = analyzeRobotsTxt(
      "User-agent: EmptyBot\nUser-agent: PatternBot\nDisallow: *.gif$\n",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.groups).toHaveLength(1);
    expect(result.value.diagnostics).toEqual([]);
    expect(result.value.formatted).toContain("Disallow: *.gif$");

    const empty = analyzeRobotsTxt("User-agent: EmptyBot\n");
    expect(empty.ok && empty.value.diagnostics).toEqual([
      expect.objectContaining({ code: "EMPTY_GROUP", path: "groups[0]" }),
    ]);
  });

  it("rejects empty and oversized input while accepting 500 KiB", () => {
    expect(analyzeRobotsTxt(" \n")).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "EMPTY_INPUT" }),
    });
    const prefix = "User-agent: *\nDisallow: ";
    const valid = `${prefix}/${"a".repeat(500 * 1024 - prefix.length - 1)}`;
    expect(analyzeRobotsTxt(valid).ok).toBe(true);
    const oversized = `#${"a".repeat(maximumRobotsTxtBytes)}`;
    expect(analyzeRobotsTxt(oversized)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "LIMIT_EXCEEDED" }),
    });
  });
});
