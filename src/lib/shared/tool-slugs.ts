import toolSlugData from "./generated/tool-slugs.json";

export const toolSlugs: readonly string[] = toolSlugData;

export type ToolSlug = string;

const toolSlugSet = new Set(toolSlugs);

export function isToolSlug(value: unknown): value is ToolSlug {
  return typeof value === "string" && toolSlugSet.has(value);
}
