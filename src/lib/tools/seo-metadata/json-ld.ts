import type { ToolExecutionResult } from "../types";
import type {
  JsonLdAnalysis,
  JsonLdObject,
  JsonLdPreviewItem,
  JsonLdTemplateGeneration,
  JsonLdTemplateInput,
  JsonLdValue,
  SeoDiagnostic,
  SeoDiagnosticSummary,
} from "./types";

const schemaContext = "https://schema.org";
const supportedTypes = new Set([
  "Article",
  "Organization",
  "LocalBusiness",
  "Product",
  "FAQPage",
  "BreadcrumbList",
]);
const urlProperties = new Set(["url", "image", "logo", "sameAs", "item"]);
const dateProperties = new Set(["datePublished", "dateModified"]);

function optionalText(value: string | undefined) {
  const normalized = value?.trim();
  return normalized || undefined;
}

function compactObject(
  entries: ReadonlyArray<readonly [string, JsonLdValue | undefined]>,
): JsonLdObject {
  return Object.fromEntries(
    entries.filter(
      (entry): entry is readonly [string, JsonLdValue] =>
        entry[1] !== undefined,
    ),
  );
}

function requiredText(value: string, path: string) {
  const normalized = value.trim();
  if (normalized) return { ok: true as const, value: normalized };
  return {
    ok: false as const,
    error: {
      code: "EMPTY_INPUT" as const,
      message: `${path} is required.`,
      path,
    },
  };
}

function requiredItems<T>(items: T[], path: string) {
  if (items.length) return { ok: true as const, value: items };
  return {
    ok: false as const,
    error: {
      code: "EMPTY_INPUT" as const,
      message: `${path} must contain at least one item.`,
      path,
    },
  };
}

export function generateJsonLdTemplate(
  input: JsonLdTemplateInput,
): ToolExecutionResult<JsonLdTemplateGeneration> {
  let value: JsonLdObject;
  switch (input.kind) {
    case "Article": {
      const headline = requiredText(input.headline, "headline");
      if (!headline.ok) return headline;
      value = compactObject([
        ["@context", schemaContext],
        ["@type", input.kind],
        ["headline", headline.value],
        ["description", optionalText(input.description)],
        ["url", optionalText(input.url)],
        ["image", optionalText(input.image)],
        [
          "author",
          optionalText(input.author)
            ? {
                "@type": "Person",
                name: optionalText(input.author)!,
              }
            : undefined,
        ],
        ["datePublished", optionalText(input.datePublished)],
        ["dateModified", optionalText(input.dateModified)],
      ]);
      break;
    }
    case "Organization": {
      const name = requiredText(input.name, "name");
      if (!name.ok) return name;
      const sameAs = input.sameAs?.map((item) => item.trim()).filter(Boolean);
      value = compactObject([
        ["@context", schemaContext],
        ["@type", input.kind],
        ["name", name.value],
        ["url", optionalText(input.url)],
        ["logo", optionalText(input.logo)],
        ["sameAs", sameAs?.length ? sameAs : undefined],
      ]);
      break;
    }
    case "LocalBusiness": {
      const name = requiredText(input.name, "name");
      if (!name.ok) return name;
      const address = compactObject([
        ["@type", "PostalAddress"],
        ["streetAddress", optionalText(input.address?.streetAddress)],
        ["addressLocality", optionalText(input.address?.addressLocality)],
        ["addressRegion", optionalText(input.address?.addressRegion)],
        ["postalCode", optionalText(input.address?.postalCode)],
        ["addressCountry", optionalText(input.address?.addressCountry)],
      ]);
      value = compactObject([
        ["@context", schemaContext],
        ["@type", input.kind],
        ["name", name.value],
        ["url", optionalText(input.url)],
        ["telephone", optionalText(input.telephone)],
        ["address", Object.keys(address).length > 1 ? address : undefined],
      ]);
      break;
    }
    case "Product": {
      const name = requiredText(input.name, "name");
      if (!name.ok) return name;
      const offer = compactObject([
        ["@type", "Offer"],
        ["price", optionalText(input.price)],
        ["priceCurrency", optionalText(input.priceCurrency)?.toUpperCase()],
        [
          "availability",
          input.availability
            ? `${schemaContext}/${input.availability}`
            : undefined,
        ],
        ["url", optionalText(input.offerUrl)],
      ]);
      value = compactObject([
        ["@context", schemaContext],
        ["@type", input.kind],
        ["name", name.value],
        ["description", optionalText(input.description)],
        ["image", optionalText(input.image)],
        ["sku", optionalText(input.sku)],
        [
          "brand",
          optionalText(input.brand)
            ? { "@type": "Brand", name: optionalText(input.brand)! }
            : undefined,
        ],
        ["offers", Object.keys(offer).length > 1 ? offer : undefined],
      ]);
      break;
    }
    case "FAQPage": {
      const items = requiredItems(input.items, "items");
      if (!items.ok) return items;
      const mainEntity: JsonLdObject[] = [];
      for (const [index, item] of items.value.entries()) {
        const question = requiredText(
          item.question,
          `items[${index}].question`,
        );
        if (!question.ok) return question;
        const answer = requiredText(item.answer, `items[${index}].answer`);
        if (!answer.ok) return answer;
        mainEntity.push({
          "@type": "Question",
          name: question.value,
          acceptedAnswer: {
            "@type": "Answer",
            text: answer.value,
          },
        });
      }
      value = {
        "@context": schemaContext,
        "@type": input.kind,
        mainEntity,
      };
      break;
    }
    case "BreadcrumbList": {
      const items = requiredItems(input.items, "items");
      if (!items.ok) return items;
      const itemListElement: JsonLdObject[] = [];
      for (const [index, item] of items.value.entries()) {
        const name = requiredText(item.name, `items[${index}].name`);
        if (!name.ok) return name;
        itemListElement.push(
          compactObject([
            ["@type", "ListItem"],
            ["position", index + 1],
            ["name", name.value],
            ["item", optionalText(item.item)],
          ]),
        );
      }
      value = {
        "@context": schemaContext,
        "@type": input.kind,
        itemListElement,
      };
      break;
    }
  }
  return {
    ok: true,
    value: {
      kind: input.kind,
      value,
      source: JSON.stringify(value, null, 2),
    },
  };
}

function isObject(value: JsonLdValue): value is JsonLdObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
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

function isHttpUrl(value: string) {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

function validateUrlValue(
  value: JsonLdValue,
  path: string,
  diagnostics: SeoDiagnostic[],
) {
  const values = Array.isArray(value) ? value : [value];
  for (const [index, candidate] of values.entries()) {
    if (typeof candidate !== "string" || !isHttpUrl(candidate)) {
      addDiagnostic(
        diagnostics,
        "INVALID_URL",
        "error",
        Array.isArray(value) ? `${path}[${index}]` : path,
        "URL values must be absolute HTTP or HTTPS URLs.",
      );
    }
  }
}

function validateDateValue(
  value: JsonLdValue,
  path: string,
  diagnostics: SeoDiagnostic[],
) {
  const text = typeof value === "string" ? value : "";
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})(T.*)?$/u);
  const calendarDate = match
    ? new Date(
        Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
      )
    : null;
  const validCalendarDate =
    Boolean(match && calendarDate) &&
    calendarDate!.getUTCFullYear() === Number(match![1]) &&
    calendarDate!.getUTCMonth() === Number(match![2]) - 1 &&
    calendarDate!.getUTCDate() === Number(match![3]);
  if (!match || !validCalendarDate || Number.isNaN(Date.parse(text))) {
    addDiagnostic(
      diagnostics,
      "INVALID_DATE",
      "error",
      path,
      "Date values must use a valid ISO 8601 date or date-time.",
    );
  }
}

function requireProperty(
  object: JsonLdObject,
  property: string,
  path: string,
  diagnostics: SeoDiagnostic[],
) {
  const value = object[property];
  if (
    value === undefined ||
    value === null ||
    (typeof value === "string" && !value.trim())
  ) {
    addDiagnostic(
      diagnostics,
      "MISSING_REQUIRED_PROPERTY",
      "error",
      `${path}.${property}`,
      `${property} is required for this type.`,
    );
    return false;
  }
  return true;
}

function requireObjectArray(
  object: JsonLdObject,
  property: string,
  path: string,
  diagnostics: SeoDiagnostic[],
) {
  const value = object[property];
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.some((item) => !isObject(item))
  ) {
    addDiagnostic(
      diagnostics,
      "INVALID_PROPERTY_TYPE",
      "error",
      `${path}.${property}`,
      `${property} must be a non-empty array of objects.`,
    );
    return undefined;
  }
  return value as JsonLdObject[];
}

function validateFaq(
  object: JsonLdObject,
  path: string,
  diagnostics: SeoDiagnostic[],
) {
  const items = requireObjectArray(object, "mainEntity", path, diagnostics);
  for (const [index, item] of items?.entries() ?? []) {
    const itemPath = `${path}.mainEntity[${index}]`;
    if (item["@type"] !== "Question") {
      addDiagnostic(
        diagnostics,
        "INVALID_PROPERTY_TYPE",
        "error",
        `${itemPath}.@type`,
        "FAQ entries must use the Question type.",
      );
    }
    requireProperty(item, "name", itemPath, diagnostics);
    const answer = item.acceptedAnswer;
    if (!isObject(answer)) {
      addDiagnostic(
        diagnostics,
        "INVALID_PROPERTY_TYPE",
        "error",
        `${itemPath}.acceptedAnswer`,
        "acceptedAnswer must be an Answer object.",
      );
      continue;
    }
    if (answer["@type"] !== "Answer") {
      addDiagnostic(
        diagnostics,
        "INVALID_PROPERTY_TYPE",
        "error",
        `${itemPath}.acceptedAnswer.@type`,
        "acceptedAnswer must use the Answer type.",
      );
    }
    requireProperty(answer, "text", `${itemPath}.acceptedAnswer`, diagnostics);
  }
}

function validateBreadcrumbs(
  object: JsonLdObject,
  path: string,
  diagnostics: SeoDiagnostic[],
) {
  const items = requireObjectArray(
    object,
    "itemListElement",
    path,
    diagnostics,
  );
  for (const [index, item] of items?.entries() ?? []) {
    const itemPath = `${path}.itemListElement[${index}]`;
    if (item["@type"] !== "ListItem") {
      addDiagnostic(
        diagnostics,
        "INVALID_PROPERTY_TYPE",
        "error",
        `${itemPath}.@type`,
        "Breadcrumb entries must use the ListItem type.",
      );
    }
    requireProperty(item, "name", itemPath, diagnostics);
    if (item.item !== undefined)
      validateUrlValue(item.item, `${itemPath}.item`, diagnostics);
    if (item.position !== index + 1) {
      addDiagnostic(
        diagnostics,
        "INVALID_POSITION",
        "warning",
        `${itemPath}.position`,
        "Breadcrumb positions should be sequential and start at 1.",
      );
    }
  }
}

function validateProduct(
  object: JsonLdObject,
  path: string,
  diagnostics: SeoDiagnostic[],
) {
  requireProperty(object, "name", path, diagnostics);
  const offers = object.offers;
  if (offers === undefined) return;
  if (!isObject(offers)) {
    addDiagnostic(
      diagnostics,
      "INVALID_PROPERTY_TYPE",
      "error",
      `${path}.offers`,
      "offers must be an Offer object.",
    );
    return;
  }
  if (offers.url !== undefined)
    validateUrlValue(offers.url, `${path}.offers.url`, diagnostics);
  if (offers.availability !== undefined)
    validateUrlValue(
      offers.availability,
      `${path}.offers.availability`,
      diagnostics,
    );
  const hasPrice = offers.price !== undefined;
  const hasCurrency = offers.priceCurrency !== undefined;
  if (hasPrice !== hasCurrency) {
    addDiagnostic(
      diagnostics,
      "INCOMPLETE_OFFER",
      "warning",
      `${path}.offers`,
      "price and priceCurrency should be provided together.",
    );
  }
  if (
    hasPrice &&
    (typeof offers.price !== "string" ||
      !offers.price.trim() ||
      !Number.isFinite(Number(offers.price)) ||
      Number(offers.price) < 0)
  ) {
    addDiagnostic(
      diagnostics,
      "INVALID_PRICE",
      "error",
      `${path}.offers.price`,
      "price must be a non-negative numeric string.",
    );
  }
  if (
    hasCurrency &&
    (typeof offers.priceCurrency !== "string" ||
      !/^[A-Z]{3}$/u.test(offers.priceCurrency))
  ) {
    addDiagnostic(
      diagnostics,
      "INVALID_CURRENCY",
      "error",
      `${path}.offers.priceCurrency`,
      "priceCurrency must be a three-letter uppercase currency code.",
    );
  }
}

function typeNames(value: JsonLdValue | undefined) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value))
    return value.filter((item): item is string => typeof item === "string");
  return [];
}

function nestedItemCount(object: JsonLdObject) {
  return ["mainEntity", "itemListElement", "@graph"].reduce((count, key) => {
    const value = object[key];
    return count + (Array.isArray(value) ? value.length : 0);
  }, 0);
}

function previewFor(object: JsonLdObject, path: string): JsonLdPreviewItem {
  const types = typeNames(object["@type"]);
  const title = ["name", "headline"].find(
    (key) => typeof object[key] === "string" && object[key].trim(),
  );
  return {
    path,
    type: types.join(", ") || "Unknown",
    title: title ? (object[title] as string) : undefined,
    nestedItems: nestedItemCount(object),
  };
}

function validateObject(
  object: JsonLdObject,
  path: string,
  diagnostics: SeoDiagnostic[],
  preview: JsonLdPreviewItem[],
  contextInherited = false,
) {
  if (!contextInherited) {
    if (object["@context"] === undefined) {
      addDiagnostic(
        diagnostics,
        "MISSING_CONTEXT",
        "warning",
        `${path}.@context`,
        "@context is missing; use https://schema.org for these templates.",
      );
    } else if (
      object["@context"] !== schemaContext &&
      object["@context"] !== `${schemaContext}/`
    ) {
      addDiagnostic(
        diagnostics,
        "UNRECOGNIZED_CONTEXT",
        "warning",
        `${path}.@context`,
        "This offline validator only recognizes the Schema.org HTTPS context.",
      );
    }
  }

  const types = typeNames(object["@type"]);
  const graph = object["@graph"];
  const isGraphContainer =
    Array.isArray(graph) && graph.length > 0 && graph.every(isObject);
  if (!types.length && !isGraphContainer) {
    addDiagnostic(
      diagnostics,
      "MISSING_TYPE",
      "error",
      `${path}.@type`,
      "@type must be a string or a non-empty array of strings.",
    );
  } else {
    for (const type of types) {
      if (!supportedTypes.has(type)) {
        addDiagnostic(
          diagnostics,
          "UNSUPPORTED_TYPE",
          "warning",
          `${path}.@type`,
          `${type} is not covered by the version 1 offline template rules.`,
        );
      }
    }
  }

  for (const [property, value] of Object.entries(object)) {
    const propertyPath = `${path}.${property}`;
    if (urlProperties.has(property)) {
      validateUrlValue(value, propertyPath, diagnostics);
    } else if (dateProperties.has(property)) {
      validateDateValue(value, propertyPath, diagnostics);
    }
  }

  if (types.includes("Article"))
    requireProperty(object, "headline", path, diagnostics);
  if (types.includes("Organization") || types.includes("LocalBusiness"))
    requireProperty(object, "name", path, diagnostics);
  if (types.includes("Article") && object.author !== undefined) {
    if (isObject(object.author))
      requireProperty(object.author, "name", `${path}.author`, diagnostics);
    else if (typeof object.author !== "string") {
      addDiagnostic(
        diagnostics,
        "INVALID_PROPERTY_TYPE",
        "error",
        `${path}.author`,
        "author must be a name string or an object with a name.",
      );
    }
  }
  if (types.includes("LocalBusiness") && object.address !== undefined) {
    if (isObject(object.address)) {
      if (
        object.address["@type"] !== undefined &&
        object.address["@type"] !== "PostalAddress"
      ) {
        addDiagnostic(
          diagnostics,
          "INVALID_PROPERTY_TYPE",
          "error",
          `${path}.address.@type`,
          "address must use the PostalAddress type.",
        );
      }
    } else {
      addDiagnostic(
        diagnostics,
        "INVALID_PROPERTY_TYPE",
        "error",
        `${path}.address`,
        "address must be a PostalAddress object.",
      );
    }
  }
  if (types.includes("Product") && object.brand !== undefined) {
    if (isObject(object.brand))
      requireProperty(object.brand, "name", `${path}.brand`, diagnostics);
    else if (typeof object.brand !== "string") {
      addDiagnostic(
        diagnostics,
        "INVALID_PROPERTY_TYPE",
        "error",
        `${path}.brand`,
        "brand must be a name string or an object with a name.",
      );
    }
  }
  if (types.includes("Product")) validateProduct(object, path, diagnostics);
  if (types.includes("FAQPage")) validateFaq(object, path, diagnostics);
  if (types.includes("BreadcrumbList"))
    validateBreadcrumbs(object, path, diagnostics);

  preview.push(previewFor(object, path));
  if (graph !== undefined) {
    if (!Array.isArray(graph) || graph.some((item) => !isObject(item))) {
      addDiagnostic(
        diagnostics,
        "INVALID_PROPERTY_TYPE",
        "error",
        `${path}.@graph`,
        "@graph must be an array of objects.",
      );
    } else {
      for (const [index, child] of graph.entries()) {
        validateObject(
          child as JsonLdObject,
          `${path}.@graph[${index}]`,
          diagnostics,
          preview,
          object["@context"] !== undefined || contextInherited,
        );
      }
    }
  }
}

function parseLocation(source: string, message: string) {
  const directMatch = message.match(/line (\d+) column (\d+)/iu);
  if (directMatch) {
    return { line: Number(directMatch[1]), column: Number(directMatch[2]) };
  }
  const positionMatch = message.match(/position (\d+)/iu);
  const tokenMatch = message.match(/Unexpected token '([^']+)'/u);
  const offset = positionMatch
    ? Number(positionMatch[1])
    : /unexpected end/iu.test(message)
      ? source.length
      : tokenMatch
        ? source.lastIndexOf(tokenMatch[1])
        : undefined;
  if (offset === undefined || !Number.isFinite(offset)) return undefined;
  const prefix = source.slice(0, offset);
  const lines = prefix.split("\n");
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
}

function formatReport(analysis: Omit<JsonLdAnalysis, "report">) {
  return [
    "JSON-LD Workbench",
    "Offline rule version: 1",
    `Documents: ${analysis.preview.length}`,
    `Diagnostics: ${analysis.summary.errors} errors, ${analysis.summary.warnings} warnings`,
    ...analysis.diagnostics.map(
      (diagnostic) =>
        `${diagnostic.severity.toUpperCase()} ${diagnostic.code} (${diagnostic.path}): ${diagnostic.message}`,
    ),
    "",
    "Formatted JSON-LD",
    analysis.formatted,
  ].join("\n");
}

export function analyzeJsonLd(
  source: string,
): ToolExecutionResult<JsonLdAnalysis> {
  if (!source.trim()) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "JSON-LD source is required.",
        path: "$",
      },
    };
  }

  let parsed: JsonLdValue;
  try {
    parsed = JSON.parse(source) as JsonLdValue;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON.";
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "JSON-LD must use strict JSON syntax.",
        path: "$",
        location: parseLocation(source, message),
      },
    };
  }

  if (
    (!isObject(parsed) && !Array.isArray(parsed)) ||
    (Array.isArray(parsed) &&
      (!parsed.length || parsed.some((item) => !isObject(item))))
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message:
          "The JSON-LD root must be an object or a non-empty array of objects.",
        path: "$",
      },
    };
  }

  const value = parsed as JsonLdObject | JsonLdObject[];
  const diagnostics: SeoDiagnostic[] = [];
  const preview: JsonLdPreviewItem[] = [];
  const objects = Array.isArray(value) ? value : [value];
  for (const [index, object] of objects.entries()) {
    validateObject(
      object,
      Array.isArray(value) ? `$[${index}]` : "$",
      diagnostics,
      preview,
    );
  }
  const summary = summaryFor(diagnostics);
  const formatted = JSON.stringify(value, null, 2);
  const partial = { value, formatted, diagnostics, summary, preview };
  return {
    ok: true,
    value: {
      ...partial,
      report: formatReport(partial),
    },
  };
}
