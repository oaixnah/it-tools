import type { Locale } from "@/lib/i18n/config";
import type { Metadata, Route } from "next";

import {
  toolCategories,
  toolRegistry,
  type RegisteredTool,
  type ToolSlug,
} from "./catalog";
import type { ToolCapability } from "./types";

export { toolCategories, toolRegistry };
export type { RegisteredTool, ToolSlug };
export { getToolPrivacyCopy } from "./privacy-copy";

export function isToolSlug(value: string): value is ToolSlug {
  return toolRegistry.some((tool) => tool.slug === value);
}

export function getTool(slug: string) {
  return toolRegistry.find((tool) => tool.slug === slug);
}

export function getToolHref(locale: Locale, slug: ToolSlug): Route {
  return `/${locale}/tools/${slug}` as Route;
}

export function getRelatedTools(tool: RegisteredTool) {
  return tool.relatedTools
    .map((slug) => getTool(slug))
    .filter((related): related is RegisteredTool => Boolean(related));
}

export function hasToolCapability(
  tool: RegisteredTool,
  capability: ToolCapability,
) {
  return (tool.capabilities as readonly ToolCapability[]).includes(capability);
}

export function getToolMetadata(
  tool: RegisteredTool,
  locale: Locale,
): Metadata {
  const canonical = getToolHref(locale, tool.slug);
  return {
    title: tool.seo.title[locale],
    description: tool.seo.description[locale],
    keywords: tool.keywords[locale],
    alternates: {
      canonical,
      languages: {
        zh: getToolHref("zh", tool.slug),
        en: getToolHref("en", tool.slug),
      },
    },
  };
}
