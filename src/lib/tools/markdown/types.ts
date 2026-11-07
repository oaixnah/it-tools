import type { Locale } from "@/lib/i18n/config";
import type { ToolWarning } from "@/lib/tools/types";

export interface MarkdownHeading {
  depth: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  id: string;
}

export type MarkdownRequest =
  | { operation: "render"; source: string; locale: Locale }
  | { operation: "html-to-markdown"; source: string; locale: Locale };

export type MarkdownResponse =
  | {
      operation: "render";
      html: string;
      previewHtml: string;
      headings: MarkdownHeading[];
      tocMarkdown: string;
      warnings: ToolWarning[];
    }
  | {
      operation: "html-to-markdown";
      markdown: string;
      warnings: ToolWarning[];
    };
