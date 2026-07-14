import type { ToolDefinition } from "./types";

export const toolRegistry = [
  {
    slug: "json-formatter",
    category: "data-conversion",
    name: {
      zh: "JSON 格式化",
      en: "JSON Formatter",
    },
    description: {
      zh: "格式化、压缩、校验 JSON，并转换为 YAML、XML 或 TOML。",
      en: "Format, minify, validate, and convert JSON data.",
    },
    keywords: {
      zh: ["JSON", "格式化", "压缩", "校验", "美化", "数据"],
      en: ["JSON", "format", "minify", "validate", "beautify", "data"],
    },
    executionMode: "local",
    sensitivity: "standard",
    inputType: "text",
    outputType: "text",
    requiredPlan: "free",
    relatedTools: ["yaml-formatter", "xml-formatter", "toml-formatter"],
  },
  {
    slug: "yaml-formatter",
    category: "data-conversion",
    name: { zh: "YAML 格式化", en: "YAML Formatter" },
    description: {
      zh: "格式化、校验 YAML 1.2 数据，并转换为 JSON。",
      en: "Format and validate YAML 1.2, or convert it to JSON.",
    },
    keywords: {
      zh: ["YAML", "YML", "格式化", "校验", "JSON", "转换", "数据"],
      en: ["YAML", "YML", "format", "validate", "JSON", "convert", "data"],
    },
    executionMode: "local",
    sensitivity: "standard",
    inputType: "text",
    outputType: "text",
    requiredPlan: "free",
    relatedTools: ["json-formatter"],
  },
  {
    slug: "xml-formatter",
    category: "data-conversion",
    name: { zh: "XML 格式化", en: "XML Formatter" },
    description: {
      zh: "格式化、校验 XML 数据，并通过明确映射转换为 JSON。",
      en: "Format and validate XML, or convert it to JSON.",
    },
    keywords: {
      zh: ["XML", "格式化", "校验", "JSON", "转换", "属性", "数据"],
      en: ["XML", "format", "validate", "JSON", "convert", "attribute", "data"],
    },
    executionMode: "local",
    sensitivity: "standard",
    inputType: "text",
    outputType: "text",
    requiredPlan: "free",
    relatedTools: ["json-formatter"],
  },
  {
    slug: "toml-formatter",
    category: "data-conversion",
    name: { zh: "TOML 格式化", en: "TOML Formatter" },
    description: {
      zh: "格式化、校验 TOML 数据，并转换为 JSON。",
      en: "Format and validate TOML, or convert it to JSON.",
    },
    keywords: {
      zh: ["TOML", "格式化", "校验", "JSON", "转换", "配置", "数据"],
      en: ["TOML", "format", "validate", "JSON", "convert", "config", "data"],
    },
    executionMode: "local",
    sensitivity: "standard",
    inputType: "text",
    outputType: "text",
    requiredPlan: "free",
    relatedTools: ["json-formatter"],
  },
] as const satisfies readonly ToolDefinition[];

export function getTool(slug: string): ToolDefinition | undefined {
  return toolRegistry.find((tool) => tool.slug === slug);
}
