import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface OpenAiDefinitionCopy {
  mode: string;
  structuredOutput: string;
  functionTool: string;
  generate: string;
  clear: string;
  name: string;
  description: string;
  schema: string;
  namePlaceholder: string;
  descriptionPlaceholder: string;
  schemaPlaceholder: string;
  privacy: string;
  strictBoundary: string;
  schemaBoundary: string;
  scope: string;
  result: string;
  empty: string;
  properties: string;
  objects: string;
  depth: string;
  enumValues: string;
  outputBytes: string;
  copyDefinition: string;
  downloadDefinition: string;
  reportNotice: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface OpenAiDefinitionErrorCopy {
  emptyInput: string;
  name: string;
  description: string;
  limitExceeded: string;
  schemaSource: string;
  fallback: string;
}

type OpenAiDefinitionCopyBundle = {
  ui: OpenAiDefinitionCopy;
  errors: OpenAiDefinitionErrorCopy;
};

const zh: OpenAiDefinitionCopyBundle = {
  ui: {
    mode: "定义模式",
    structuredOutput: "结构化输出",
    functionTool: "函数工具",
    generate: "生成严格定义",
    clear: "清空",
    name: "名称",
    description: "描述",
    schema: "JSON Schema",
    namePlaceholder: "例如 weather_result",
    descriptionPlaceholder: "说明何时以及如何使用此定义",
    schemaPlaceholder: "粘贴严格 JSON Schema…",
    privacy:
      "名称、描述、Schema 与生成定义仅保留在当前页面内存中，不上传、不进入历史或工作区。",
    strictBoundary:
      "面向 OpenAI Responses API：结构化输出生成 text.format，函数工具生成 tools 数组；始终 strict: true。",
    schemaBoundary:
      "根必须是 object 且不能使用 anyOf；每个 object 必须 additionalProperties: false，并把全部 properties 列入 required。",
    scope:
      "本工具只校验受支持的严格 Schema 子集并生成定义；不调用模型、不注册或执行工具。",
    result: "OpenAI 定义",
    empty: "生成后在此显示严格定义。",
    properties: "属性",
    objects: "对象 Schema",
    depth: "最大深度",
    enumValues: "枚举值",
    outputBytes: "输出字节",
    copyDefinition: "复制定义",
    downloadDefinition: "下载定义",
    reportNotice:
      "脱敏报告只含模式、严格边界和计数，不含名称、描述、Schema 或生成定义。",
    copyReport: "复制脱敏报告",
    downloadReport: "下载脱敏报告",
    downloaded: "已开始下载",
  },
  errors: {
    emptyInput: "请输入 JSON Schema。",
    name: "名称必须使用 1–64 个 ASCII 字母、数字、下划线或连字符。",
    description: "描述不能超过 1,024 个字符。",
    limitExceeded: "JSON Schema 不能超过 1 MiB UTF-8。",
    schemaSource: "JSON Schema 必须是严格 JSON，且不能包含空字节。",
    fallback:
      "Schema 不符合 OpenAI 严格子集；请检查根对象、required、additionalProperties、关键字与资源上限。",
  },
};

const en: OpenAiDefinitionCopyBundle = {
  ui: {
    mode: "Definition mode",
    structuredOutput: "Structured output",
    functionTool: "Function tool",
    generate: "Generate strict definition",
    clear: "Clear",
    name: "Name",
    description: "Description",
    schema: "JSON Schema",
    namePlaceholder: "For example, weather_result",
    descriptionPlaceholder: "Explain when and how to use this definition",
    schemaPlaceholder: "Paste a strict JSON Schema…",
    privacy:
      "The name, description, Schema, and generated definition stay only in this page's memory: no upload, history, or workspace persistence.",
    strictBoundary:
      "Targets the OpenAI Responses API: structured output uses text.format and function tools use the tools array; strict is always true.",
    schemaBoundary:
      "The root must be an object without anyOf; every object must set additionalProperties: false and list every property in required.",
    scope:
      "This tool validates the supported strict Schema subset and generates definitions only; it never calls a model, registers, or executes a tool.",
    result: "OpenAI definition",
    empty: "Generate to preview the strict definition.",
    properties: "Properties",
    objects: "Object schemas",
    depth: "Maximum depth",
    enumValues: "Enum values",
    outputBytes: "Output bytes",
    copyDefinition: "Copy definition",
    downloadDefinition: "Download definition",
    reportNotice:
      "The redacted report contains only mode, strict boundaries, and counts—never the name, description, Schema, or generated definition.",
    copyReport: "Copy redacted report",
    downloadReport: "Download redacted report",
    downloaded: "Download started",
  },
  errors: {
    emptyInput: "Enter a JSON Schema.",
    name: "The name must use 1–64 ASCII letters, digits, underscores, or hyphens.",
    description: "The description cannot exceed 1,024 characters.",
    limitExceeded: "The JSON Schema cannot exceed 1 MiB of UTF-8.",
    schemaSource:
      "The JSON Schema must be strict JSON and cannot contain null bytes.",
    fallback:
      "The Schema does not match the strict OpenAI subset; check the root object, required, additionalProperties, keywords, and resource limits.",
  },
};

export const openAiDefinitionCopyBundle: LocalizedCopy<OpenAiDefinitionCopyBundle> =
  {
    zh,
    en,
  };

export function openAiDefinitionCopyFor(locale: Locale): OpenAiDefinitionCopy {
  return localizedCopy(locale, openAiDefinitionCopyBundle).ui;
}

export function openAiDefinitionErrorCopyFor(
  locale: Locale,
): OpenAiDefinitionErrorCopy {
  return localizedCopy(locale, openAiDefinitionCopyBundle).errors;
}
