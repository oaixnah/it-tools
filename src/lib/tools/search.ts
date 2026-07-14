import type { Locale } from "@/lib/i18n/config";
import { toolRegistry } from "./registry";

function normalize(value: string) {
  return value.trim().toLocaleLowerCase();
}

export function searchTools(query: string, locale: Locale) {
  const normalizedQuery = normalize(query);

  if (!normalizedQuery) {
    return [...toolRegistry];
  }

  return toolRegistry
    .map((tool) => {
      const names = [tool.name[locale], tool.name.zh, tool.name.en].map(
        normalize,
      );
      const keywords = [
        ...tool.keywords[locale],
        ...tool.keywords.zh,
        ...tool.keywords.en,
      ].map(normalize);
      const descriptions = [
        tool.description[locale],
        tool.description.zh,
        tool.description.en,
      ].map(normalize);
      const score = Math.max(
        ...names.map((name) =>
          name === normalizedQuery
            ? 100
            : name.startsWith(normalizedQuery)
              ? 80
              : name.includes(normalizedQuery)
                ? 60
                : 0,
        ),
        ...keywords.map((keyword) =>
          keyword === normalizedQuery
            ? 50
            : keyword.includes(normalizedQuery)
              ? 30
              : 0,
        ),
        ...descriptions.map((description) =>
          description.includes(normalizedQuery) ? 10 : 0,
        ),
      );
      return { tool, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ tool }) => tool);
}
