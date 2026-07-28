import type {
  MetaTagGeneration,
  MetaTagInput,
  MetaPageType,
  NormalizedMetaTagInput,
  SeoDiagnostic,
  SeoDiagnosticSummary,
  TwitterCardType,
} from "./types";
import type { ToolExecutionResult } from "../types";

export const metaTitleHeuristicVersion = 1;
export const metaTitleRecommendedLength = 60;
export const metaDescriptionRecommendedLength = 160;

const pageTypes = new Set<MetaPageType>(["website", "article"]);
const twitterCards = new Set<TwitterCardType>([
  "summary",
  "summary_large_image",
]);

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function optionalText(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function normalizeHttpUrl(
  value: string | undefined,
  path: "canonicalUrl" | "imageUrl",
) {
  const normalized = optionalText(value);
  if (!normalized) return { ok: true as const, value: undefined };
  try {
    const parsed = new URL(normalized);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      !parsed.hostname
    ) {
      throw new Error("unsupported protocol");
    }
    return { ok: true as const, value: parsed.href };
  } catch {
    return {
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message: `${path === "canonicalUrl" ? "Canonical URL" : "Image URL"} must be an absolute HTTP or HTTPS URL.`,
        path,
      },
    };
  }
}

function countCharacters(value: string) {
  return [...value].length;
}

function summarize(diagnostics: SeoDiagnostic[]): SeoDiagnosticSummary {
  return diagnostics.reduce(
    (summary, diagnostic) => {
      summary[diagnostic.severity === "error" ? "errors" : "warnings"] += 1;
      return summary;
    },
    { errors: 0, warnings: 0 },
  );
}

function renderHtml(input: NormalizedMetaTagInput) {
  const title = escapeHtml(input.title);
  const lines = [
    `<title>${title}</title>`,
    ...(input.description
      ? [`<meta name="description" content="${escapeHtml(input.description)}">`]
      : []),
    ...(input.canonicalUrl
      ? [`<link rel="canonical" href="${escapeHtml(input.canonicalUrl)}">`]
      : []),
    `<meta property="og:title" content="${title}">`,
    ...(input.description
      ? [
          `<meta property="og:description" content="${escapeHtml(input.description)}">`,
        ]
      : []),
    ...(input.canonicalUrl
      ? [`<meta property="og:url" content="${escapeHtml(input.canonicalUrl)}">`]
      : []),
    ...(input.siteName
      ? [
          `<meta property="og:site_name" content="${escapeHtml(input.siteName)}">`,
        ]
      : []),
    `<meta property="og:type" content="${input.pageType}">`,
    ...(input.language
      ? [`<meta property="og:locale" content="${escapeHtml(input.language)}">`]
      : []),
    ...(input.imageUrl
      ? [`<meta property="og:image" content="${escapeHtml(input.imageUrl)}">`]
      : []),
    `<meta name="twitter:card" content="${input.twitterCard}">`,
    `<meta name="twitter:title" content="${title}">`,
    ...(input.description
      ? [
          `<meta name="twitter:description" content="${escapeHtml(input.description)}">`,
        ]
      : []),
    ...(input.imageUrl
      ? [`<meta name="twitter:image" content="${escapeHtml(input.imageUrl)}">`]
      : []),
    ...(input.twitterAccount
      ? [
          `<meta name="twitter:site" content="${escapeHtml(input.twitterAccount)}">`,
        ]
      : []),
  ];
  return lines.join("\n");
}

function formatReport(
  input: NormalizedMetaTagInput,
  html: string,
  diagnostics: SeoDiagnostic[],
  summary: SeoDiagnosticSummary,
) {
  return [
    "Meta Tag Generator",
    `Heuristic version: ${metaTitleHeuristicVersion}`,
    `Title characters: ${countCharacters(input.title)}`,
    `Description characters: ${countCharacters(input.description ?? "")}`,
    `Diagnostics: ${summary.errors} errors, ${summary.warnings} warnings`,
    ...diagnostics.map(
      (diagnostic) =>
        `${diagnostic.severity.toUpperCase()} ${diagnostic.code} (${diagnostic.path}): ${diagnostic.message}`,
    ),
    "",
    "Generated HTML",
    html,
  ].join("\n");
}

export function generateMetaTags(
  candidate: MetaTagInput,
): ToolExecutionResult<MetaTagGeneration> {
  const title = candidate.title.trim();
  if (!title) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Title is required.",
        path: "title",
      },
    };
  }
  if (!pageTypes.has(candidate.pageType)) {
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        message: "Page type must be website or article.",
        path: "pageType",
      },
    };
  }
  if (!twitterCards.has(candidate.twitterCard)) {
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        message: "Twitter Card must be summary or summary_large_image.",
        path: "twitterCard",
      },
    };
  }
  const canonicalUrl = normalizeHttpUrl(candidate.canonicalUrl, "canonicalUrl");
  if (!canonicalUrl.ok) return { ok: false, error: canonicalUrl.error };
  const imageUrl = normalizeHttpUrl(candidate.imageUrl, "imageUrl");
  if (!imageUrl.ok) return { ok: false, error: imageUrl.error };

  const account = optionalText(candidate.twitterAccount);
  const input: NormalizedMetaTagInput = {
    version: 1,
    title,
    description: optionalText(candidate.description),
    canonicalUrl: canonicalUrl.value,
    siteName: optionalText(candidate.siteName),
    pageType: candidate.pageType,
    language: optionalText(candidate.language),
    imageUrl: imageUrl.value,
    twitterCard: candidate.twitterCard,
    twitterAccount: account ? `@${account.replace(/^@+/u, "")}` : undefined,
  };
  const diagnostics: SeoDiagnostic[] = [];
  if (countCharacters(title) > metaTitleRecommendedLength) {
    diagnostics.push({
      code: "TITLE_OVER_RECOMMENDED_LENGTH",
      severity: "warning",
      path: "title",
      message: `Title is longer than the ${metaTitleRecommendedLength}-character heuristic.`,
    });
  }
  if (
    input.description &&
    countCharacters(input.description) > metaDescriptionRecommendedLength
  ) {
    diagnostics.push({
      code: "DESCRIPTION_OVER_RECOMMENDED_LENGTH",
      severity: "warning",
      path: "description",
      message: `Description is longer than the ${metaDescriptionRecommendedLength}-character heuristic.`,
    });
  }
  const summary = summarize(diagnostics);
  const html = renderHtml(input);
  return {
    ok: true,
    value: {
      input,
      html,
      diagnostics,
      summary,
      report: formatReport(input, html, diagnostics, summary),
    },
  };
}
