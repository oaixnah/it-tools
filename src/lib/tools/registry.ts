import type { Locale } from "@/lib/i18n/config";
import type { Metadata, Route } from "next";

import type {
  LocalizedText,
  ToolCapability,
  ToolDefinition,
  ToolSeo,
} from "./types";

type ToolDefinitionInput = Omit<ToolDefinition, "seo"> & {
  seo?: Partial<ToolSeo>;
};

function defineTool<const T extends ToolDefinitionInput>(tool: T) {
  return {
    ...tool,
    seo: {
      title: tool.seo?.title ?? tool.name,
      description: tool.seo?.description ?? tool.description,
    },
  } as T & { seo: ToolSeo };
}

export const toolCategories = {
  "data-conversion": {
    name: { zh: "数据与转换", en: "Data & conversion" },
  },
  "text-code": {
    name: { zh: "文本与代码", en: "Text & code" },
  },
  "encoding-decoding": {
    name: { zh: "编码与解码", en: "Encoding & decoding" },
  },
} as const satisfies Record<string, { name: LocalizedText }>;

const standardCapabilities = [
  "offline",
  "file-output",
  "progress",
  "cancel",
  "history",
] as const satisfies readonly ToolCapability[];

const instantTextCapabilities = [
  "offline",
  "file-input",
  "file-output",
  "history",
] as const satisfies readonly ToolCapability[];

const workerTextCapabilities = [
  "offline",
  "file-input",
  "file-output",
  "progress",
  "cancel",
  "history",
] as const satisfies readonly ToolCapability[];

export const toolRegistry = [
  defineTool({
    slug: "json-formatter",
    icon: "braces",
    category: "data-conversion",
    name: {
      zh: "JSON 格式化",
      en: "JSON Formatter",
    },
    description: {
      zh: "格式化、修复、排序、树形查看并使用 JSONPath 查询 JSON。",
      en: "Format, repair, sort, explore, and query JSON with JSONPath.",
    },
    formatLabel: { zh: "JSON", en: "JSON" },
    keywords: {
      zh: [
        "JSON",
        "格式化",
        "压缩",
        "校验",
        "修复",
        "排序",
        "树形",
        "JSONPath",
        "查询",
        "美化",
        "数据",
      ],
      en: [
        "JSON",
        "format",
        "minify",
        "validate",
        "repair",
        "sort",
        "tree",
        "JSONPath",
        "query",
        "beautify",
        "data",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "data-diff",
      "yaml-formatter",
      "xml-formatter",
      "toml-formatter",
      "ini-formatter",
      "properties-formatter",
      "csv-viewer",
      "tsv-viewer",
    ],
  }),
  defineTool({
    slug: "data-diff",
    icon: "git-compare-arrows",
    category: "data-conversion",
    name: { zh: "数据 Diff 与 Patch", en: "Data Diff & Patch" },
    description: {
      zh: "跨格式比较结构化数据，并生成或应用 RFC 6902 JSON Patch。",
      en: "Compare structured data across formats and generate or apply RFC 6902 JSON Patch.",
    },
    formatLabel: { zh: "RFC 6902", en: "RFC 6902" },
    keywords: {
      zh: [
        "Diff",
        "Patch",
        "JSON Patch",
        "RFC 6902",
        "对比",
        "比较",
        "差异",
        "结构",
        "JSON Pointer",
      ],
      en: [
        "diff",
        "patch",
        "JSON Patch",
        "RFC 6902",
        "compare",
        "difference",
        "structure",
        "JSON Pointer",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "json-formatter",
      "yaml-formatter",
      "xml-formatter",
      "toml-formatter",
      "ini-formatter",
      "properties-formatter",
    ],
  }),
  defineTool({
    slug: "yaml-formatter",
    icon: "file-code",
    category: "data-conversion",
    name: { zh: "YAML 格式化", en: "YAML Formatter" },
    description: {
      zh: "格式化、校验 YAML 1.2 数据，并与其他结构化数据格式互转。",
      en: "Format and validate YAML 1.2, or convert it to other formats.",
    },
    formatLabel: { zh: "YAML", en: "YAML" },
    keywords: {
      zh: ["YAML", "YML", "格式化", "校验", "JSON", "转换", "数据"],
      en: ["YAML", "YML", "format", "validate", "JSON", "convert", "data"],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "json-formatter",
      "data-diff",
      "ini-formatter",
      "properties-formatter",
    ],
  }),
  defineTool({
    slug: "xml-formatter",
    icon: "code-xml",
    category: "data-conversion",
    name: { zh: "XML 格式化", en: "XML Formatter" },
    description: {
      zh: "格式化、校验 XML 数据，并通过明确映射与其他格式互转。",
      en: "Format and validate XML, or convert it to other data formats.",
    },
    formatLabel: { zh: "XML", en: "XML" },
    keywords: {
      zh: ["XML", "格式化", "校验", "JSON", "转换", "属性", "数据"],
      en: ["XML", "format", "validate", "JSON", "convert", "attribute", "data"],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "json-formatter",
      "data-diff",
      "ini-formatter",
      "properties-formatter",
    ],
  }),
  defineTool({
    slug: "toml-formatter",
    icon: "file-cog",
    category: "data-conversion",
    name: { zh: "TOML 格式化", en: "TOML Formatter" },
    description: {
      zh: "格式化、校验 TOML 数据，并与其他结构化数据格式互转。",
      en: "Format and validate TOML, or convert it to other formats.",
    },
    formatLabel: { zh: "TOML", en: "TOML" },
    keywords: {
      zh: ["TOML", "格式化", "校验", "JSON", "转换", "配置", "数据"],
      en: ["TOML", "format", "validate", "JSON", "convert", "config", "data"],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "json-formatter",
      "data-diff",
      "ini-formatter",
      "properties-formatter",
    ],
  }),
  defineTool({
    slug: "ini-formatter",
    icon: "settings",
    category: "data-conversion",
    name: { zh: "INI 格式化", en: "INI Formatter" },
    description: {
      zh: "格式化、校验 INI 配置，并与其他结构化数据格式互转。",
      en: "Format and validate INI, or convert it to other data formats.",
    },
    formatLabel: { zh: "INI", en: "INI" },
    keywords: {
      zh: ["INI", "配置", "格式化", "校验", "转换", "section", "数据"],
      en: ["INI", "config", "format", "validate", "convert", "section", "data"],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "properties-formatter",
      "json-formatter",
      "data-diff",
      "toml-formatter",
    ],
  }),
  defineTool({
    slug: "properties-formatter",
    icon: "file-key",
    category: "data-conversion",
    name: { zh: "Properties 格式化", en: "Properties Formatter" },
    description: {
      zh: "格式化、校验 Java Properties 配置，并与其他数据格式互转。",
      en: "Format and validate Java Properties, or convert it to other formats.",
    },
    formatLabel: { zh: "Properties", en: "Properties" },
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
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "ini-formatter",
      "json-formatter",
      "data-diff",
      "toml-formatter",
    ],
  }),
  defineTool({
    slug: "csv-viewer",
    icon: "table",
    category: "data-conversion",
    name: { zh: "CSV 查看与转换", en: "CSV Viewer & Converter" },
    description: {
      zh: "预览、筛选、排序、去重 CSV，并导出为常用表格格式。",
      en: "Preview, filter, sort, deduplicate, and export CSV table data.",
    },
    formatLabel: { zh: "CSV", en: "CSV" },
    keywords: {
      zh: ["CSV", "表格", "预览", "筛选", "排序", "去重", "导出", "转换"],
      en: [
        "CSV",
        "table",
        "preview",
        "filter",
        "sort",
        "deduplicate",
        "export",
        "convert",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: ["file-input", ...standardCapabilities],
    requiredPlan: "free",
    relatedTools: ["tsv-viewer", "json-formatter"],
  }),
  defineTool({
    slug: "tsv-viewer",
    icon: "columns",
    category: "data-conversion",
    name: { zh: "TSV 查看与转换", en: "TSV Viewer & Converter" },
    description: {
      zh: "预览、筛选、排序、去重 TSV，并导出为常用表格格式。",
      en: "Preview, filter, sort, deduplicate, and export TSV table data.",
    },
    formatLabel: { zh: "TSV", en: "TSV" },
    keywords: {
      zh: ["TSV", "制表符", "表格", "预览", "筛选", "排序", "去重", "导出"],
      en: [
        "TSV",
        "tab separated",
        "table",
        "preview",
        "filter",
        "sort",
        "deduplicate",
        "export",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: ["file-input", ...standardCapabilities],
    requiredPlan: "free",
    relatedTools: ["csv-viewer", "json-formatter"],
  }),
  defineTool({
    slug: "json-schema-mock",
    icon: "file-json",
    category: "data-conversion",
    name: { zh: "JSON Schema 与 Mock", en: "JSON Schema & Mock" },
    description: {
      zh: "校验 JSON Schema、从样例推导 Schema，并生成可复现的 Mock 数据。",
      en: "Validate JSON Schema, infer schemas from samples, and generate reproducible mock data.",
    },
    formatLabel: { zh: "JSON Schema", en: "JSON Schema" },
    keywords: {
      zh: ["JSON Schema", "校验", "生成", "Mock", "假数据", "Draft 2020-12"],
      en: [
        "JSON Schema",
        "validate",
        "generate",
        "mock",
        "fake data",
        "Draft 2020-12",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "json-formatter",
      "data-structure-generator",
      "query-transform-lab",
    ],
  }),
  defineTool({
    slug: "query-transform-lab",
    icon: "flask",
    category: "data-conversion",
    name: { zh: "查询与转换表达式", en: "Query & Transform Lab" },
    description: {
      zh: "在本地测试 JSONPath、JMESPath、jq、XPath 与 XSLT。",
      en: "Test JSONPath, JMESPath, jq, XPath, and XSLT locally.",
    },
    formatLabel: { zh: "JSON · XML", en: "JSON · XML" },
    keywords: {
      zh: ["JSONPath", "JMESPath", "jq", "XPath", "XSLT", "查询", "表达式"],
      en: [
        "JSONPath",
        "JMESPath",
        "jq",
        "XPath",
        "XSLT",
        "query",
        "expression",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: ["json-formatter", "xml-formatter", "json-schema-mock"],
  }),
  defineTool({
    slug: "data-structure-generator",
    icon: "code",
    category: "data-conversion",
    name: { zh: "数据结构生成器", en: "Data Structure Generator" },
    description: {
      zh: "从 JSON、YAML 或 XML 生成七种语言的纯数据模型。",
      en: "Generate pure data models in seven languages from JSON, YAML, or XML.",
    },
    formatLabel: {
      zh: "JSON · YAML · XML → Code",
      en: "JSON · YAML · XML → Code",
    },
    keywords: {
      zh: [
        "TypeScript",
        "JavaScript",
        "Go",
        "Java",
        "Python",
        "C#",
        "Rust",
        "结构体",
      ],
      en: [
        "TypeScript",
        "JavaScript",
        "Go",
        "Java",
        "Python",
        "C#",
        "Rust",
        "model",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text"],
    outputTypes: ["text", "file"],
    capabilities: standardCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "json-formatter",
      "yaml-formatter",
      "xml-formatter",
      "json-schema-mock",
    ],
  }),
  defineTool({
    slug: "text-case-converter",
    icon: "case-sensitive",
    category: "text-code",
    name: { zh: "文本大小写转换", en: "Text Case Converter" },
    description: {
      zh: "实时转换大小写、标题格式和常用编程命名格式。",
      en: "Convert letter case, title styles, and identifier naming formats in real time.",
    },
    formatLabel: { zh: "Text → Case", en: "Text → Case" },
    keywords: {
      zh: [
        "文本",
        "大小写",
        "标题格式",
        "驼峰",
        "下划线",
        "短横线",
        "camelCase",
        "PascalCase",
      ],
      en: [
        "text",
        "case",
        "uppercase",
        "lowercase",
        "title case",
        "camelCase",
        "PascalCase",
        "snake case",
        "kebab case",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: instantTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["line-processor", "text-statistics"],
  }),
  defineTool({
    slug: "line-processor",
    icon: "list-filter",
    category: "text-code",
    name: { zh: "行处理工具", en: "Line Processor" },
    description: {
      zh: "排序、去重、筛选、编号并批量修改文本行。",
      en: "Sort, deduplicate, filter, number, and batch-edit lines of text.",
    },
    formatLabel: { zh: "Lines", en: "Lines" },
    keywords: {
      zh: [
        "文本",
        "行",
        "排序",
        "去重",
        "反转",
        "筛选",
        "编号",
        "前缀",
        "后缀",
        "替换",
        "空行",
      ],
      en: [
        "text",
        "lines",
        "sort",
        "deduplicate",
        "reverse",
        "filter",
        "number",
        "prefix",
        "suffix",
        "replace",
        "blank lines",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: instantTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["text-case-converter", "text-statistics"],
  }),
  defineTool({
    slug: "text-statistics",
    icon: "chart-column",
    category: "text-code",
    name: { zh: "文本统计", en: "Text Statistics" },
    description: {
      zh: "统计字符、词、行、字节、阅读时间和字符频率。",
      en: "Count characters, words, lines, bytes, reading time, and character frequency.",
    },
    formatLabel: { zh: "Text → Stats", en: "Text → Stats" },
    keywords: {
      zh: [
        "文本",
        "统计",
        "字符数",
        "词数",
        "行数",
        "字节",
        "阅读时间",
        "字符频率",
      ],
      en: [
        "text",
        "statistics",
        "character count",
        "word count",
        "line count",
        "bytes",
        "reading time",
        "frequency",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: instantTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["text-case-converter", "line-processor"],
  }),
  defineTool({
    slug: "regex-tester",
    icon: "regex",
    category: "text-code",
    name: { zh: "正则表达式测试", en: "Regex Tester" },
    description: {
      zh: "测试 JavaScript 正则表达式、替换文本并查看编号与命名捕获组。",
      en: "Test JavaScript regular expressions, replace text, and inspect numbered and named captures.",
    },
    formatLabel: { zh: "RegExp", en: "RegExp" },
    keywords: {
      zh: ["正则", "表达式", "匹配", "替换", "捕获组", "JavaScript", "RegExp"],
      en: [
        "regex",
        "regular expression",
        "match",
        "replace",
        "capture group",
        "JavaScript",
        "RegExp",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: workerTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["line-processor", "text-diff", "code-formatter"],
  }),
  defineTool({
    slug: "text-diff",
    icon: "file-diff",
    category: "text-code",
    name: { zh: "文本 Diff", en: "Text Diff" },
    description: {
      zh: "按行或词比较两段文本，并生成精确的 unified diff 补丁。",
      en: "Compare two texts by line or word and generate an exact unified diff patch.",
    },
    formatLabel: { zh: "Text Diff", en: "Text Diff" },
    keywords: {
      zh: ["文本", "代码", "Diff", "比较", "差异", "补丁", "unified diff"],
      en: [
        "text",
        "code",
        "diff",
        "compare",
        "difference",
        "patch",
        "unified diff",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: workerTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["data-diff", "regex-tester", "code-formatter"],
  }),
  defineTool({
    slug: "code-formatter",
    icon: "wand-sparkles",
    category: "text-code",
    name: { zh: "代码格式化", en: "Code Formatter" },
    description: {
      zh: "在本地安全格式化或压缩 HTML、CSS、JavaScript、SQL 和 Markdown。",
      en: "Safely format or minify HTML, CSS, JavaScript, SQL, and Markdown locally.",
    },
    formatLabel: { zh: "Code", en: "Code" },
    keywords: {
      zh: [
        "代码",
        "格式化",
        "美化",
        "压缩",
        "HTML",
        "CSS",
        "JavaScript",
        "SQL",
        "Markdown",
      ],
      en: [
        "code",
        "format",
        "beautify",
        "minify",
        "HTML",
        "CSS",
        "JavaScript",
        "SQL",
        "Markdown",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: workerTextCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "markdown-workbench",
      "regex-tester",
      "text-diff",
      "json-formatter",
    ],
  }),
  defineTool({
    slug: "markdown-workbench",
    icon: "notebook-pen",
    category: "text-code",
    name: { zh: "Markdown 工作台", en: "Markdown Workbench" },
    description: {
      zh: "安全预览 GFM、生成目录，并在 Markdown 与 HTML 之间互转。",
      en: "Safely preview GFM, generate a table of contents, and convert between Markdown and HTML.",
    },
    formatLabel: { zh: "Markdown ↔ HTML", en: "Markdown ↔ HTML" },
    keywords: {
      zh: [
        "Markdown",
        "GFM",
        "编辑器",
        "预览",
        "目录",
        "TOC",
        "HTML",
        "转换",
        "表格",
        "任务列表",
      ],
      en: [
        "Markdown",
        "GFM",
        "editor",
        "preview",
        "table of contents",
        "TOC",
        "HTML",
        "convert",
        "table",
        "task list",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: workerTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["code-formatter", "text-diff", "text-statistics"],
  }),
  defineTool({
    slug: "text-generator",
    icon: "text-cursor-input",
    category: "text-code",
    name: { zh: "文本生成器", en: "Text Generator" },
    description: {
      zh: "生成 Slug、Lorem Ipsum、ASCII Art 和编辑器代码片段。",
      en: "Generate slugs, Lorem Ipsum, ASCII art, and editor snippets.",
    },
    formatLabel: { zh: "Text", en: "Text" },
    keywords: {
      zh: [
        "Slug",
        "Lorem Ipsum",
        "ASCII Art",
        "代码片段",
        "VS Code",
        "JetBrains",
        "Sublime",
        "生成器",
      ],
      en: [
        "slug",
        "Lorem Ipsum",
        "ASCII art",
        "snippet",
        "VS Code",
        "JetBrains",
        "Sublime",
        "generator",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: workerTextCapabilities,
    requiredPlan: "free",
    relatedTools: [
      "text-case-converter",
      "code-formatter",
      "unicode-inspector",
    ],
  }),
  defineTool({
    slug: "unicode-inspector",
    icon: "scan-text",
    category: "text-code",
    name: { zh: "Unicode 检查器", en: "Unicode Inspector" },
    description: {
      zh: "查询 Unicode 17 字符，检测不可见字符和文件编码。",
      en: "Look up Unicode 17 characters and detect invisible text or file encodings.",
    },
    formatLabel: { zh: "Unicode 17", en: "Unicode 17" },
    keywords: {
      zh: [
        "Unicode",
        "码点",
        "字符名称",
        "不可见字符",
        "零宽",
        "双向控制",
        "编码检测",
        "UTF-8",
      ],
      en: [
        "Unicode",
        "code point",
        "character name",
        "invisible",
        "zero width",
        "bidi",
        "encoding detection",
        "UTF-8",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: workerTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["text-statistics", "regex-tester", "text-generator"],
  }),
  defineTool({
    slug: "base-encoder",
    icon: "binary",
    category: "encoding-decoding",
    name: { zh: "Base 编码与解码", en: "Base Encoder & Decoder" },
    description: {
      zh: "在本地转换 Base64、Base64URL、Hex、Binary 和 ASCII 文本或文件。",
      en: "Convert Base64, Base64URL, Hex, Binary, and ASCII text or files locally.",
    },
    formatLabel: { zh: "Base / Bytes", en: "Base / Bytes" },
    keywords: {
      zh: [
        "Base64",
        "Base64URL",
        "Hex",
        "十六进制",
        "二进制",
        "ASCII",
        "文件",
        "编码",
        "解码",
      ],
      en: [
        "Base64",
        "Base64URL",
        "Hex",
        "hexadecimal",
        "binary",
        "ASCII",
        "file",
        "encode",
        "decode",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: workerTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["text-escape", "unicode-inspector", "url-encoder"],
  }),
  defineTool({
    slug: "url-encoder",
    icon: "link",
    category: "encoding-decoding",
    name: { zh: "URL 编码与查询字符串", en: "URL Encoder & Query Parser" },
    description: {
      zh: "编码或解码 URL，并解析、编辑和构建有序查询参数。",
      en: "Encode or decode URLs, then parse, edit, and build ordered query parameters.",
    },
    formatLabel: { zh: "URL / Query", en: "URL / Query" },
    keywords: {
      zh: [
        "URL",
        "URI",
        "百分号",
        "查询字符串",
        "参数",
        "URLSearchParams",
        "编码",
        "解码",
      ],
      en: [
        "URL",
        "URI",
        "percent",
        "query string",
        "parameter",
        "URLSearchParams",
        "encode",
        "decode",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: workerTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["base-encoder", "text-escape", "json-formatter"],
  }),
  defineTool({
    slug: "text-escape",
    icon: "text-quote",
    category: "encoding-decoding",
    name: { zh: "文本转义与反转义", en: "Text Escape & Unescape" },
    description: {
      zh: "转换 HTML Entity、Unicode Escape 和 JavaScript 字符串转义。",
      en: "Convert HTML entities, Unicode escapes, and JavaScript string escapes.",
    },
    formatLabel: { zh: "Escape", en: "Escape" },
    keywords: {
      zh: [
        "HTML Entity",
        "实体",
        "Unicode Escape",
        "JavaScript",
        "字符串",
        "转义",
        "反转义",
      ],
      en: [
        "HTML entity",
        "Unicode escape",
        "JavaScript",
        "string",
        "escape",
        "unescape",
      ],
    },
    executionMode: "local",
    sensitivity: "normal",
    privacy: { retention: "none" },
    inputTypes: ["text", "file"],
    outputTypes: ["text", "file"],
    capabilities: workerTextCapabilities,
    requiredPlan: "free",
    relatedTools: ["base-encoder", "url-encoder", "unicode-inspector"],
  }),
] as const satisfies readonly ToolDefinition[];

export type ToolSlug = (typeof toolRegistry)[number]["slug"];
export type RegisteredTool = (typeof toolRegistry)[number];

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

export function getToolPrivacyCopy(tool: RegisteredTool, locale: Locale) {
  const zh = locale === "zh";
  return {
    badge: zh ? "本地处理" : "Local processing",
    title: zh ? "隐私与数据处理" : "Privacy & data handling",
    processingLabel: zh ? "处理位置" : "Processing",
    processingValue: zh ? "仅在此浏览器中" : "Only in this browser",
    sensitivityLabel: zh ? "敏感级别" : "Sensitivity",
    sensitivityValue:
      tool.sensitivity === "normal"
        ? zh
          ? "普通"
          : "Normal"
        : tool.sensitivity === "personal"
          ? zh
            ? "个人"
            : "Personal"
          : zh
            ? "机密"
            : "Secret",
    retentionLabel: zh ? "服务器保留" : "Server retention",
    retentionValue:
      tool.privacy.retention === "none"
        ? zh
          ? "不保留"
          : "None"
        : tool.privacy.retention === "session"
          ? zh
            ? "会话期间"
            : "For the session"
          : zh
            ? "账户内"
            : "In your account",
    workspace: zh
      ? "执行历史默认关闭。只有在你为此工具明确开启后，浏览器才会在本地保存可恢复快照；不会上传至服务器。"
      : "Execution history is off by default. Restorable snapshots are saved locally only after you explicitly enable it for this tool; nothing is uploaded.",
  };
}
