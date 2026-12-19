import { describe, expect, it } from "vitest";

import { maxTextInputBytes } from "@/lib/tools/text/types";

import { executeMarkdown } from "./transform";

describe("Markdown rendering", () => {
  it("renders CommonMark, GFM, stable headings, a TOC, and footnotes", async () => {
    const result = await executeMarkdown({
      operation: "render",
      locale: "en",
      source: `# Hello 世界

## Repeat
## Repeat

| Name | Done |
| --- | --- |
| Ada | yes |

- [x] shipped
- ~~removed~~

A note[^1].

[^1]: Local only.`,
    });

    expect(result.ok).toBe(true);
    if (!result.ok || result.value.operation !== "render") return;
    expect(result.value.html).toContain("<table>");
    expect(result.value.html).toContain('type="checkbox" checked disabled');
    expect(result.value.html).toContain("<del>removed</del>");
    expect(result.value.html).toContain("Footnotes");
    expect(result.value.headings.map(({ id }) => id)).toEqual([
      "user-content-hello-世界",
      "user-content-repeat",
      "user-content-repeat-1",
    ]);
    expect(result.value.tocMarkdown).toContain(
      "- [Hello 世界](#user-content-hello-世界)",
    );
    expect(result.value.tocMarkdown).toContain(
      "  - [Repeat](#user-content-repeat)",
    );
  });

  it("uses localized footnote labels for Chinese renders", async () => {
    const result = await executeMarkdown({
      operation: "render",
      locale: "zh",
      source: "A note[^1].\n\n[^1]: Local only.",
    });

    expect(result.ok).toBe(true);
    if (!result.ok || result.value.operation !== "render") return;
    expect(result.value.html).toContain("脚注");
    expect(result.value.html).toContain("返回正文");
  });

  it("sanitizes raw HTML and dangerous protocols", async () => {
    const result = await executeMarkdown({
      operation: "render",
      locale: "en",
      source:
        '# Safe\n\n<script>alert(1)</script><span onclick="alert(2)">text</span>\n\n[x](javascript:alert(3))',
    });

    expect(result.ok).toBe(true);
    if (!result.ok || result.value.operation !== "render") return;
    expect(result.value.html).not.toMatch(/script|onclick|javascript:/i);
    expect(result.value.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "RAW_HTML_REMOVED" }),
      ]),
    );
  });

  it("keeps image markup in HTML but never emits a fetchable preview image", async () => {
    const result = await executeMarkdown({
      operation: "render",
      locale: "en",
      source: "![private](https://example.com/private.png)",
    });

    expect(result.ok).toBe(true);
    if (!result.ok || result.value.operation !== "render") return;
    expect(result.value.html).toContain(
      'src="https://example.com/private.png"',
    );
    expect(result.value.previewHtml).not.toContain("<img");
    expect(result.value.previewHtml).toContain("markdown-remote-media");
    expect(result.value.warnings[0]?.code).toBe("REMOTE_MEDIA_BLOCKED");
  });

  it("returns an empty render and enforces shared text limits", async () => {
    const empty = await executeMarkdown({
      operation: "render",
      locale: "en",
      source: "",
    });
    expect(empty).toEqual({
      ok: true,
      value: {
        operation: "render",
        html: "",
        previewHtml: "",
        headings: [],
        tocMarkdown: "",
        warnings: [],
      },
    });

    const binary = await executeMarkdown({
      operation: "render",
      locale: "en",
      source: "a\0b",
    });
    expect(!binary.ok && binary.error.code).toBe("INVALID_INPUT");

    const oversized = await executeMarkdown({
      operation: "render",
      locale: "en",
      source: "a".repeat(maxTextInputBytes + 1),
    });
    expect(!oversized.ok && oversized.error.code).toBe("LIMIT_EXCEEDED");
  });
});

describe("HTML to Markdown", () => {
  it("converts semantic HTML to normalized GFM", async () => {
    const result = await executeMarkdown({
      operation: "html-to-markdown",
      locale: "en",
      source:
        "<h1>Title</h1><p><strong>Bold</strong> and <a href='https://example.com'>link</a>.</p><table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody></table><pre><code>const ok = true</code></pre>",
    });

    expect(result.ok).toBe(true);
    if (!result.ok || result.value.operation !== "html-to-markdown") return;
    expect(result.value.markdown).toContain("# Title");
    expect(result.value.markdown).toContain("**Bold**");
    expect(result.value.markdown).toContain("[link](https://example.com)");
    expect(result.value.markdown).toContain("| Name |");
    expect(result.value.markdown).toContain("const ok = true");
  });

  it("removes unsafe HTML and rejects empty input", async () => {
    const unsafe = await executeMarkdown({
      operation: "html-to-markdown",
      locale: "en",
      source:
        "<p>Keep me</p><script>alert(1)</script><iframe src='https://example.com'></iframe>",
    });
    expect(unsafe.ok).toBe(true);
    if (unsafe.ok && unsafe.value.operation === "html-to-markdown") {
      expect(unsafe.value.markdown).toContain("Keep me");
      expect(unsafe.value.markdown).not.toContain("alert");
      expect(unsafe.value.warnings[0]?.code).toBe("UNSUPPORTED_HTML_REMOVED");
    }

    const empty = await executeMarkdown({
      operation: "html-to-markdown",
      locale: "en",
      source: " ",
    });
    expect(!empty.ok && empty.error.code).toBe("EMPTY_INPUT");
  });
});
