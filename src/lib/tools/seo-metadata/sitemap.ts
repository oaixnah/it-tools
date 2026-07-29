import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";

import type { ToolExecutionResult } from "../types";
import type {
  SeoDiagnostic,
  SeoDiagnosticSummary,
  SitemapAnalysis,
  SitemapChangeFrequency,
  SitemapDocumentKind,
  SitemapGeneration,
  SitemapGenerationInput,
  SitemapIndexEntry,
  SitemapUrlEntry,
} from "./types";

export const sitemapRuleVersion = 1;
export const sitemapNamespace = "http://www.sitemaps.org/schemas/sitemap/0.9";
export const maximumSitemapEntries = 50_000;
export const maximumSitemapBytes = 50 * 1024 * 1024;
export const maximumSitemapSourceBytes = 5 * 1024 * 1024;
export const maximumSitemapLocationCharacters = 2_048;

const changeFrequencies = new Set<SitemapChangeFrequency>([
  "always",
  "hourly",
  "daily",
  "weekly",
  "monthly",
  "yearly",
  "never",
]);

const parserOptions = {
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: false,
  ignoreDeclaration: true,
  ignorePiTags: true,
  maxNestedTags: 100,
} as const;

const builderOptions = {
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  format: true,
  indentBy: "  ",
  suppressEmptyNode: false,
  processEntities: true,
} as const;

type XmlObject = Record<string, unknown>;

function utf8Length(value: string) {
  return new TextEncoder().encode(value).length;
}

function summaryFor(diagnostics: SeoDiagnostic[]): SeoDiagnosticSummary {
  return diagnostics.reduce(
    (summary, diagnostic) => {
      summary[diagnostic.severity === "error" ? "errors" : "warnings"] += 1;
      return summary;
    },
    { errors: 0, warnings: 0 },
  );
}

function addDiagnostic(
  diagnostics: SeoDiagnostic[],
  code: string,
  severity: SeoDiagnostic["severity"],
  path: string,
  message: string,
) {
  diagnostics.push({ code, severity, path, message });
}

function optionalText(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function normalizeLocation(value: string) {
  const normalized = value.trim();
  if (
    !normalized ||
    [...normalized].length >= maximumSitemapLocationCharacters
  ) {
    return undefined;
  }
  try {
    const parsed = new URL(normalized);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      !parsed.hostname
    ) {
      return undefined;
    }
    return parsed.href;
  } catch {
    return undefined;
  }
}

function validDateParts(year: string, month: string, day: string) {
  const date = new Date(`${year}-${month}-${day}T00:00:00Z`);
  return (
    !Number.isNaN(date.valueOf()) &&
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() + 1 === Number(month) &&
    date.getUTCDate() === Number(day)
  );
}

function isW3cDate(value: string) {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (date) return validDateParts(date[1]!, date[2]!, date[3]!);
  const dateTime =
    /^(\d{4})-(\d{2})-(\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/u.exec(
      value,
    );
  return Boolean(
    dateTime &&
    validDateParts(dateTime[1]!, dateTime[2]!, dateTime[3]!) &&
    !Number.isNaN(Date.parse(value)),
  );
}

function isPriority(value: string) {
  return /^(?:0(?:\.\d+)?|1(?:\.0+)?)$/u.test(value);
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function validateEntries(
  input: SitemapGenerationInput,
): ToolExecutionResult<SitemapGenerationInput> {
  if (!input.entries.length) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "At least one sitemap entry is required.",
        path: "entries",
      },
    };
  }
  if (input.entries.length > maximumSitemapEntries) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "A sitemap cannot contain more than 50,000 entries.",
        path: "entries",
      },
    };
  }
  let urlsetHost: string | undefined;
  for (const [index, entry] of input.entries.entries()) {
    const location = normalizeLocation(entry.loc);
    if (!location) {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message:
            "Location must be an absolute HTTP or HTTPS URL shorter than 2,048 characters.",
          path: `entries[${index}].loc`,
        },
      };
    }
    if (input.kind === "urlset") {
      const host = new URL(location).host.toLowerCase();
      urlsetHost ??= host;
      if (host !== urlsetHost) {
        return {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message: "All URLs in a URL sitemap must use the same host.",
            path: `entries[${index}].loc`,
          },
        };
      }
    }
    const lastmod = optionalText(entry.lastmod);
    if (lastmod && !isW3cDate(lastmod)) {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message:
            "Last modified must be YYYY-MM-DD or a W3C date-time with a timezone.",
          path: `entries[${index}].lastmod`,
        },
      };
    }
    if (input.kind === "urlset") {
      const urlEntry = entry as SitemapUrlEntry;
      if (urlEntry.changefreq && !changeFrequencies.has(urlEntry.changefreq)) {
        return {
          ok: false,
          error: {
            code: "UNSUPPORTED_VALUE",
            message: "Change frequency is not a Sitemap protocol value.",
            path: `entries[${index}].changefreq`,
          },
        };
      }
      const priority = optionalText(urlEntry.priority);
      if (priority && !isPriority(priority)) {
        return {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message: "Priority must be a decimal value from 0.0 to 1.0.",
            path: `entries[${index}].priority`,
          },
        };
      }
    }
  }
  return { ok: true, value: input };
}

function renderEntry(
  kind: SitemapDocumentKind,
  entry: SitemapUrlEntry | SitemapIndexEntry,
) {
  const tag = kind === "urlset" ? "url" : "sitemap";
  const lines = [
    `  <${tag}>`,
    `    <loc>${escapeXml(new URL(entry.loc.trim()).href)}</loc>`,
  ];
  const lastmod = optionalText(entry.lastmod);
  if (lastmod) lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
  if (kind === "urlset") {
    const urlEntry = entry as SitemapUrlEntry;
    if (urlEntry.changefreq)
      lines.push(`    <changefreq>${urlEntry.changefreq}</changefreq>`);
    const priority = optionalText(urlEntry.priority);
    if (priority) lines.push(`    <priority>${escapeXml(priority)}</priority>`);
  }
  lines.push(`  </${tag}>`);
  return lines;
}

function renderDocument(
  kind: SitemapDocumentKind,
  entries: Array<SitemapUrlEntry | SitemapIndexEntry>,
) {
  const root = kind === "urlset" ? "urlset" : "sitemapindex";
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${root} xmlns="${sitemapNamespace}">`,
    ...entries.flatMap((entry) => renderEntry(kind, entry)),
    `</${root}>`,
    "",
  ].join("\n");
}

export function generateSitemap(
  input: SitemapGenerationInput,
): ToolExecutionResult<SitemapGeneration> {
  const validated = validateEntries(input);
  if (!validated.ok) return validated;
  const entries = input.entries.map((entry) => ({
    loc: new URL(entry.loc.trim()).href,
    ...(optionalText(entry.lastmod)
      ? { lastmod: optionalText(entry.lastmod) }
      : {}),
    ...(input.kind === "urlset" && (entry as SitemapUrlEntry).changefreq
      ? { changefreq: (entry as SitemapUrlEntry).changefreq }
      : {}),
    ...(input.kind === "urlset" &&
    optionalText((entry as SitemapUrlEntry).priority)
      ? { priority: optionalText((entry as SitemapUrlEntry).priority) }
      : {}),
  }));
  const source = renderDocument(input.kind, entries);
  if (utf8Length(source) > maximumSitemapBytes) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "An uncompressed sitemap cannot exceed 50 MiB.",
        path: "entries",
      },
    };
  }
  return { ok: true, value: { kind: input.kind, entries, source } };
}

function asObject(value: unknown): XmlObject | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as XmlObject)
    : undefined;
}

function asArray(value: unknown) {
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

function elementText(value: unknown) {
  if (typeof value === "string" || typeof value === "number")
    return String(value).trim();
  const object = asObject(value);
  return typeof object?.["#text"] === "string"
    ? object["#text"].trim()
    : undefined;
}

function coreChildrenFor(kind: SitemapDocumentKind) {
  return kind === "urlset"
    ? new Set(["loc", "lastmod", "changefreq", "priority"])
    : new Set(["loc", "lastmod"]);
}

function parseEntry(
  kind: SitemapDocumentKind,
  value: unknown,
  index: number,
  diagnostics: SeoDiagnostic[],
) {
  const path = `entries[${index}]`;
  const object = asObject(value);
  if (!object) {
    addDiagnostic(
      diagnostics,
      "INVALID_ENTRY",
      "error",
      path,
      "Each sitemap entry must be an XML element.",
    );
    return { entry: { loc: "" }, normalized: value, extensions: 0 };
  }
  const entryObject = object;
  const allowed = coreChildrenFor(kind);
  let extensions = 0;
  for (const key of Object.keys(entryObject)) {
    if (key.startsWith("@_") || key === "#text") continue;
    if (key.includes(":")) {
      extensions += asArray(entryObject[key]).length;
      addDiagnostic(
        diagnostics,
        "EXTENSION_ELEMENT",
        "warning",
        `${path}.${key}`,
        "Namespaced Sitemap extensions are preserved but not structurally validated.",
      );
    } else if (!allowed.has(key)) {
      addDiagnostic(
        diagnostics,
        "UNKNOWN_CORE_ELEMENT",
        "error",
        `${path}.${key}`,
        `${key} is not supported in this Sitemap document type.`,
      );
    }
  }
  function singleText(key: string, required = false) {
    const values = asArray(entryObject[key]);
    if (values.length > 1) {
      addDiagnostic(
        diagnostics,
        "DUPLICATE_ELEMENT",
        "error",
        `${path}.${key}`,
        `${key} can appear only once in an entry.`,
      );
    }
    const text = elementText(values[0]);
    if (required && !text) {
      addDiagnostic(
        diagnostics,
        "MISSING_LOCATION",
        "error",
        `${path}.loc`,
        "Each sitemap entry requires one loc element.",
      );
    }
    return text;
  }
  const loc = singleText("loc", true) ?? "";
  const lastmod = singleText("lastmod");
  const entry: SitemapUrlEntry | SitemapIndexEntry = {
    loc,
    ...(lastmod ? { lastmod } : {}),
  };
  if (!normalizeLocation(loc)) {
    addDiagnostic(
      diagnostics,
      "INVALID_LOCATION",
      "error",
      `${path}.loc`,
      "Location must be an absolute HTTP or HTTPS URL shorter than 2,048 characters.",
    );
  } else {
    entry.loc = new URL(loc).href;
  }
  if (lastmod && !isW3cDate(lastmod)) {
    addDiagnostic(
      diagnostics,
      "INVALID_LASTMOD",
      "error",
      `${path}.lastmod`,
      "Last modified must be YYYY-MM-DD or a W3C date-time with a timezone.",
    );
  }
  if (kind === "urlset") {
    const urlEntry = entry as SitemapUrlEntry;
    const changefreq = singleText("changefreq");
    const priority = singleText("priority");
    if (changefreq) {
      urlEntry.changefreq = changefreq as SitemapChangeFrequency;
      if (!changeFrequencies.has(urlEntry.changefreq)) {
        addDiagnostic(
          diagnostics,
          "INVALID_CHANGEFREQ",
          "error",
          `${path}.changefreq`,
          "Change frequency is not a Sitemap protocol value.",
        );
      }
    }
    if (priority) {
      urlEntry.priority = priority;
      if (!isPriority(priority)) {
        addDiagnostic(
          diagnostics,
          "INVALID_PRIORITY",
          "error",
          `${path}.priority`,
          "Priority must be a decimal value from 0.0 to 1.0.",
        );
      }
    }
  }
  const normalized: XmlObject = {};
  for (const key of ["loc", "lastmod", "changefreq", "priority"])
    if (entryObject[key] !== undefined) normalized[key] = entryObject[key];
  for (const [key, child] of Object.entries(entryObject))
    if (key.includes(":")) normalized[key] = child;
  return { entry, normalized, extensions };
}

function formatParsedDocument(rootName: string, root: XmlObject) {
  const xml = new XMLBuilder(builderOptions).build({ [rootName]: root });
  return `<?xml version="1.0" encoding="UTF-8"?>\n${xml.trimEnd()}\n`;
}

function formatReport(analysis: Omit<SitemapAnalysis, "report">) {
  return [
    "Sitemap Workbench",
    `Offline rule version: ${sitemapRuleVersion}`,
    `Document type: ${analysis.kind}`,
    `Entries: ${analysis.counts.entries}`,
    `Extensions: ${analysis.counts.extensions}`,
    `Diagnostics: ${analysis.summary.errors} errors, ${analysis.summary.warnings} warnings`,
    ...analysis.diagnostics.map(
      (diagnostic) =>
        `${diagnostic.severity.toUpperCase()} ${diagnostic.code} (${diagnostic.path}): ${diagnostic.message}`,
    ),
    "",
    "Normalized sitemap.xml",
    analysis.formatted,
  ].join("\n");
}

export function analyzeSitemap(
  source: string,
): ToolExecutionResult<SitemapAnalysis> {
  if (!source.trim()) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Sitemap XML source is required.",
        path: "$",
      },
    };
  }
  if (utf8Length(source) > maximumSitemapSourceBytes) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "Sitemap source must not exceed 5 MiB of UTF-8 text.",
        path: "$",
      },
    };
  }
  const unsafe = /<!\s*(?:DOCTYPE|ENTITY)\b/iu.exec(source);
  if (unsafe) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "DTD, DOCTYPE, and entity declarations are not supported.",
        path: "$",
      },
    };
  }
  const validation = XMLValidator.validate(source);
  if (validation !== true) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: `Source must use well-formed XML syntax: ${validation.err.msg}`,
        path: "$",
        location: {
          line: validation.err.line,
          column: validation.err.col,
        },
      },
    };
  }
  let parsed: XmlObject;
  try {
    parsed = new XMLParser(parserOptions).parse(source) as XmlObject;
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message:
          error instanceof Error ? error.message : "Unable to parse XML.",
        path: "$",
      },
    };
  }
  const roots = Object.keys(parsed).filter(
    (key) => key !== "?xml" && !key.startsWith("#"),
  );
  const rootName = roots[0];
  if (
    roots.length !== 1 ||
    (rootName !== "urlset" && rootName !== "sitemapindex")
  ) {
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        message:
          "The root element must be urlset or sitemapindex in the Sitemap namespace.",
        path: "$",
      },
    };
  }
  const kind: SitemapDocumentKind = rootName === "urlset" ? "urlset" : "index";
  const root = asObject(parsed[rootName]) ?? {};
  if (root["@_xmlns"] !== sitemapNamespace) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: `The root element must declare ${sitemapNamespace}.`,
        path: `${rootName}.@xmlns`,
      },
    };
  }
  const entryTag = kind === "urlset" ? "url" : "sitemap";
  const rawEntries = asArray(root[entryTag]);
  if (rawEntries.length > maximumSitemapEntries) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "A sitemap cannot contain more than 50,000 entries.",
        path: "entries",
      },
    };
  }
  const diagnostics: SeoDiagnostic[] = [];
  for (const key of Object.keys(root)) {
    if (key.startsWith("@_") || key === entryTag) continue;
    if (key.includes(":")) {
      addDiagnostic(
        diagnostics,
        "EXTENSION_ELEMENT",
        "warning",
        `${rootName}.${key}`,
        "Namespaced Sitemap extensions are preserved but not structurally validated.",
      );
    } else {
      addDiagnostic(
        diagnostics,
        "UNKNOWN_CORE_ELEMENT",
        "error",
        `${rootName}.${key}`,
        `${key} is not supported in this Sitemap document type.`,
      );
    }
  }
  const parsedEntries = rawEntries.map((entry, index) =>
    parseEntry(kind, entry, index, diagnostics),
  );
  if (!parsedEntries.length) {
    addDiagnostic(
      diagnostics,
      "EMPTY_DOCUMENT",
      "warning",
      "entries",
      "The Sitemap document does not contain any entries.",
    );
  }
  const seen = new Set<string>();
  let host: string | undefined;
  for (const [index, result] of parsedEntries.entries()) {
    const normalized = normalizeLocation(result.entry.loc);
    if (!normalized) continue;
    if (seen.has(normalized)) {
      addDiagnostic(
        diagnostics,
        "DUPLICATE_LOCATION",
        "warning",
        `entries[${index}].loc`,
        "Duplicate locations can be removed without changing the Sitemap.",
      );
    }
    seen.add(normalized);
    if (kind === "urlset") {
      const currentHost = new URL(normalized).host.toLowerCase();
      host ??= currentHost;
      if (currentHost !== host) {
        addDiagnostic(
          diagnostics,
          "MIXED_HOSTS",
          "error",
          `entries[${index}].loc`,
          "All URLs in a URL sitemap must use the same host.",
        );
      }
    }
  }
  const normalizedRoot: XmlObject = {
    "@_xmlns": sitemapNamespace,
    ...(root[entryTag] === undefined
      ? {}
      : {
          [entryTag]: Array.isArray(root[entryTag])
            ? parsedEntries.map((entry) => entry.normalized)
            : parsedEntries[0]?.normalized,
        }),
  };
  for (const [key, value] of Object.entries(root))
    if (key.startsWith("@_xmlns:") || key.includes(":"))
      normalizedRoot[key] = value;
  const formatted = formatParsedDocument(rootName, normalizedRoot);
  const counts = {
    entries: parsedEntries.length,
    extensions:
      parsedEntries.reduce((count, item) => count + item.extensions, 0) +
      diagnostics.filter(
        (diagnostic) =>
          diagnostic.code === "EXTENSION_ELEMENT" &&
          !diagnostic.path.startsWith("entries["),
      ).length,
  };
  const summary = summaryFor(diagnostics);
  const partial = {
    kind,
    entries: parsedEntries.map((entry) => entry.entry),
    formatted,
    diagnostics,
    summary,
    counts,
  };
  return {
    ok: true,
    value: {
      ...partial,
      report: formatReport(partial),
    },
  };
}
