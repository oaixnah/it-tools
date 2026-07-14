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
      zh: "格式化、压缩、校验 JSON，并与其他结构化数据格式互转。",
      en: "Format, minify, validate, and convert JSON data formats.",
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
    relatedTools: [
      "yaml-formatter",
      "xml-formatter",
      "toml-formatter",
      "ini-formatter",
      "properties-formatter",
    ],
  },
  {
    slug: "yaml-formatter",
    category: "data-conversion",
    name: { zh: "YAML 格式化", en: "YAML Formatter" },
    description: {
      zh: "格式化、校验 YAML 1.2 数据，并与其他结构化数据格式互转。",
      en: "Format and validate YAML 1.2, or convert it to other formats.",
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
    relatedTools: ["json-formatter", "ini-formatter", "properties-formatter"],
  },
  {
    slug: "xml-formatter",
    category: "data-conversion",
    name: { zh: "XML 格式化", en: "XML Formatter" },
    description: {
      zh: "格式化、校验 XML 数据，并通过明确映射与其他格式互转。",
      en: "Format and validate XML, or convert it to other data formats.",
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
    relatedTools: ["json-formatter", "ini-formatter", "properties-formatter"],
  },
  {
    slug: "toml-formatter",
    category: "data-conversion",
    name: { zh: "TOML 格式化", en: "TOML Formatter" },
    description: {
      zh: "格式化、校验 TOML 数据，并与其他结构化数据格式互转。",
      en: "Format and validate TOML, or convert it to other formats.",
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
    relatedTools: ["json-formatter", "ini-formatter", "properties-formatter"],
  },
  {
    slug: "ini-formatter",
    category: "data-conversion",
    name: { zh: "INI 格式化", en: "INI Formatter" },
    description: {
      zh: "格式化、校验 INI 配置，并与其他结构化数据格式互转。",
      en: "Format and validate INI, or convert it to other data formats.",
    },
    keywords: {
      zh: ["INI", "配置", "格式化", "校验", "转换", "section", "数据"],
      en: ["INI", "config", "format", "validate", "convert", "section", "data"],
    },
    executionMode: "local",
    sensitivity: "standard",
    inputType: "text",
    outputType: "text",
    requiredPlan: "free",
    relatedTools: ["properties-formatter", "json-formatter", "toml-formatter"],
  },
  {
    slug: "properties-formatter",
    category: "data-conversion",
    name: { zh: "Properties 格式化", en: "Properties Formatter" },
    description: {
      zh: "格式化、校验 Java Properties 配置，并与其他数据格式互转。",
      en: "Format and validate Java Properties, or convert it to other formats.",
    },
    keywords: {
      zh: ["Properties", "Java", "属性", "配置", "格式化", "校验", "转换"],
      en: [
        "Properties",
        "Java",
        "property",
        "config",
        "format",
        "validate",
        "convert",
      ],
    },
    executionMode: "local",
    sensitivity: "standard",
    inputType: "text",
    outputType: "text",
    requiredPlan: "free",
    relatedTools: ["ini-formatter", "json-formatter", "toml-formatter"],
  },
] as const satisfies readonly ToolDefinition[];

export function getTool(slug: string): ToolDefinition | undefined {
  return toolRegistry.find((tool) => tool.slug === slug);
}
