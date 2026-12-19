import GithubSlugger from "github-slugger";
import type { Element, Root as HastRoot } from "hast";
import type { Heading, Root as MdastRoot } from "mdast";
import rehypeParse from "rehype-parse";
import rehypeRemark from "rehype-remark";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { visit } from "unist-util-visit";

import { markdownWorkbenchOutputCopyFor } from "@/lib/i18n/tool-copy/markdown-workbench";
import { validateTextInput } from "@/lib/tools/text/transform";
import type { ToolExecutionResult, ToolWarning } from "@/lib/tools/types";

import type {
  MarkdownHeading,
  MarkdownRequest,
  MarkdownResponse,
} from "./types";

const sanitizeSchema = {
  ...defaultSchema,
  clobberPrefix: "",
  attributes: {
    ...defaultSchema.attributes,
    a: [...(defaultSchema.attributes?.a ?? []), "rel", "target"],
    input: [
      ...(defaultSchema.attributes?.input ?? []),
      "type",
      "checked",
      "disabled",
    ],
  },
};

const blockedHtmlPattern =
  /<(?:script|style|iframe|svg|form|object|embed|video|audio|source|track)\b/i;

function nodeText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const record = node as { value?: unknown; children?: unknown[] };
  if (typeof record.value === "string") return record.value;
  return record.children?.map(nodeText).join("") ?? "";
}

function inspectMarkdown(tree: MdastRoot) {
  const slugger = new GithubSlugger();
  const headings: MarkdownHeading[] = [];
  let hasRawHtml = false;
  let hasMedia = false;

  visit(tree, (node) => {
    if (node.type === "html") hasRawHtml = true;
    if (node.type === "image" || node.type === "imageReference") {
      hasMedia = true;
    }
    if (node.type !== "heading") return;

    const heading = node as Heading;
    const text = nodeText(heading).trim() || "section";
    headings.push({
      depth: heading.depth,
      text,
      id: `user-content-${slugger.slug(text)}`,
    });
  });

  return { headings, hasRawHtml, hasMedia };
}

function applyHeadingIds(headings: MarkdownHeading[]) {
  return function headingIds() {
    return (tree: MdastRoot) => {
      let index = 0;
      visit(tree, "heading", (node) => {
        const heading = headings[index++];
        if (!heading) return;
        node.data = {
          ...node.data,
          hProperties: {
            ...node.data?.hProperties,
            id: heading.id,
          },
        };
      });
    };
  };
}

function secureExternalLinks() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "a") return;
      const href = node.properties.href;
      if (typeof href !== "string" || !/^https?:\/\//i.test(href)) return;
      node.properties.target = "_blank";
      node.properties.rel = ["noopener", "noreferrer"];
    });
  };
}

function blockPreviewMedia() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "img" || index === undefined || !parent) return;
      const source =
        typeof node.properties.src === "string" ? node.properties.src : "";
      const alt =
        typeof node.properties.alt === "string" ? node.properties.alt : "Image";
      parent.children[index] = {
        type: "element",
        tagName: "span",
        properties: {
          className: ["markdown-remote-media"],
          role: "note",
        },
        children: [
          {
            type: "text",
            value: source ? `[${alt} — ${source}]` : `[${alt}]`,
          },
        ],
      };
    });
  };
}

function tocMarkdown(headings: MarkdownHeading[]) {
  return headings
    .map((heading) => {
      const label = heading.text.replaceAll("[", "\\[").replaceAll("]", "\\]");
      return `${"  ".repeat(heading.depth - 1)}- [${label}](#${heading.id})`;
    })
    .join("\n");
}

function renderProcessor(
  headings: MarkdownHeading[],
  locale: MarkdownRequest["locale"],
  preview: boolean,
) {
  const outputCopy = markdownWorkbenchOutputCopyFor(locale);
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm, { singleTilde: false })
    .use(applyHeadingIds(headings))
    .use(remarkRehype, {
      footnoteLabel: outputCopy.footnoteLabel,
      footnoteBackLabel: outputCopy.footnoteBackLabel,
    })
    .use(rehypeSanitize, sanitizeSchema)
    .use(secureExternalLinks);

  if (preview) processor.use(blockPreviewMedia);
  return processor.use(rehypeStringify);
}

async function renderMarkdown(
  source: string,
  locale: MarkdownRequest["locale"],
): Promise<ToolExecutionResult<MarkdownResponse>> {
  const syntaxTree = unified()
    .use(remarkParse)
    .use(remarkGfm, { singleTilde: false })
    .parse(source) as MdastRoot;
  const inspection = inspectMarkdown(syntaxTree);
  const warnings: ToolWarning[] = [];

  if (inspection.hasRawHtml) {
    warnings.push({
      code: "RAW_HTML_REMOVED",
      message: "Raw HTML was removed from the rendered output.",
    });
  }
  if (inspection.hasMedia) {
    warnings.push({
      code: "REMOTE_MEDIA_BLOCKED",
      message: "Images are shown as placeholders in the private preview.",
    });
  }

  const [html, previewHtml] = await Promise.all([
    renderProcessor(inspection.headings, locale, false).process(source),
    renderProcessor(inspection.headings, locale, true).process(source),
  ]);

  return {
    ok: true,
    value: {
      operation: "render",
      html: String(html),
      previewHtml: String(previewHtml),
      headings: inspection.headings,
      tocMarkdown: tocMarkdown(inspection.headings),
      warnings,
    },
  };
}

async function htmlToMarkdown(
  source: string,
): Promise<ToolExecutionResult<MarkdownResponse>> {
  if (!source.trim()) {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", message: "HTML input is required." },
    };
  }

  const warnings: ToolWarning[] = [];
  if (blockedHtmlPattern.test(source)) {
    warnings.push({
      code: "UNSUPPORTED_HTML_REMOVED",
      message: "Unsafe or unsupported HTML elements were removed.",
    });
  }

  const markdown = await unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeRemark)
    .use(remarkGfm, { singleTilde: false })
    .use(remarkStringify, {
      bullet: "-",
      emphasis: "_",
      fences: true,
      listItemIndent: "one",
    })
    .process(source);

  return {
    ok: true,
    value: {
      operation: "html-to-markdown",
      markdown: String(markdown),
      warnings,
    },
  };
}

export async function executeMarkdown(
  request: MarkdownRequest,
): Promise<ToolExecutionResult<MarkdownResponse>> {
  const valid = validateTextInput(request.source);
  if (!valid.ok) return valid;

  try {
    return request.operation === "render"
      ? await renderMarkdown(request.source, request.locale)
      : await htmlToMarkdown(request.source);
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message:
          error instanceof Error
            ? error.message
            : "The document could not be converted.",
      },
    };
  }
}
