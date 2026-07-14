import type { Locale } from "./config";
import type { DataFormat } from "@/lib/tools/data-format/types";

export interface DataFormatterDictionary {
  name: string;
  description: string;
  localBadge: string;
  localDescription: string;
  input: string;
  output: string;
  inputPlaceholder: string;
  outputPlaceholder: string;
  format: string;
  minify: string;
  validate: string;
  example: string;
  convert: string;
  targetFormat: string;
  clear: string;
  copy: string;
  download: string;
  cancel: string;
  processing: string;
  copySuccess: string;
  copyError: string;
  downloadSuccess: string;
  validationSuccess: string;
  emptyError: string;
  invalidError: string;
  unsupportedError: string;
  cancelled: string;
  characters: string;
  line: string;
  column: string;
}

export interface Dictionary {
  metadata: {
    title: string;
    description: string;
  };
  navigation: {
    home: string;
    dataTools: string;
    openMenu: string;
    closeMenu: string;
    collapseSidebar: string;
    expandSidebar: string;
  };
  header: {
    search: string;
    searchShortcut: string;
    language: string;
    theme: string;
    light: string;
    dark: string;
    system: string;
  };
  search: {
    title: string;
    description: string;
    placeholder: string;
    noResults: string;
    tools: string;
  };
  home: {
    title: string;
    description: string;
    availableTools: string;
    availableToolsDescription: string;
    toolCountLabel: string;
    openTool: string;
    localBadge: string;
  };
  formats: Record<DataFormat, string>;
  jsonFormatter: DataFormatterDictionary;
  yamlFormatter: DataFormatterDictionary;
  xmlFormatter: DataFormatterDictionary;
  tomlFormatter: DataFormatterDictionary;
  iniFormatter: DataFormatterDictionary;
  propertiesFormatter: DataFormatterDictionary;
}

const zhFormatterCommon = {
  localBadge: "本地处理",
  localDescription: "内容仅在此设备的浏览器中处理，不会发送至服务器。",
  input: "输入",
  output: "输出",
  outputPlaceholder: "处理结果将显示在这里",
  format: "格式化",
  minify: "压缩",
  validate: "校验",
  example: "示例",
  convert: "转换",
  targetFormat: "目标格式",
  clear: "清空",
  copy: "复制",
  download: "下载",
  cancel: "取消",
  processing: "处理中…",
  copySuccess: "已复制到剪贴板",
  copyError: "复制失败，请手动复制",
  downloadSuccess: "文件已下载",
  validationSuccess: "格式校验通过",
  emptyError: "请输入内容。",
  invalidError: "格式无效",
  unsupportedError: "目标格式无法表示该数据",
  cancelled: "处理已取消。",
  characters: "字符",
  line: "行",
  column: "列",
} satisfies Omit<
  DataFormatterDictionary,
  "name" | "description" | "inputPlaceholder"
>;

const enFormatterCommon = {
  localBadge: "Local processing",
  localDescription:
    "Content is processed only in this browser and is never sent to a server.",
  input: "Input",
  output: "Output",
  outputPlaceholder: "Your result will appear here",
  format: "Format",
  minify: "Minify",
  validate: "Validate",
  example: "Example",
  convert: "Convert",
  targetFormat: "Target format",
  clear: "Clear",
  copy: "Copy",
  download: "Download",
  cancel: "Cancel",
  processing: "Processing…",
  copySuccess: "Copied to clipboard",
  copyError: "Could not copy. Please copy manually.",
  downloadSuccess: "File downloaded",
  validationSuccess: "The input is valid",
  emptyError: "Enter some content to continue.",
  invalidError: "Invalid format",
  unsupportedError: "The target format cannot represent this data",
  cancelled: "Processing cancelled.",
  characters: "characters",
  line: "line",
  column: "column",
} satisfies Omit<
  DataFormatterDictionary,
  "name" | "description" | "inputPlaceholder"
>;

const dictionaries: Record<Locale, Dictionary> = {
  zh: {
    metadata: {
      title: "IT Tools — 隐私优先的开发者工具",
      description: "在浏览器本地完成常用数据转换和开发任务。",
    },
    navigation: {
      home: "首页",
      dataTools: "数据与转换",
      openMenu: "打开导航",
      closeMenu: "关闭导航",
      collapseSidebar: "折叠侧栏",
      expandSidebar: "展开侧栏",
    },
    header: {
      search: "搜索工具",
      searchShortcut: "⌘ K",
      language: "切换语言",
      theme: "主题",
      light: "浅色",
      dark: "深色",
      system: "跟随系统",
    },
    search: {
      title: "搜索工具",
      description: "按名称或关键词查找工具",
      placeholder: "搜索 JSON、YAML、XML、TOML、INI、Properties…",
      noResults: "没有找到匹配的工具",
      tools: "工具",
    },
    home: {
      title: "工具启动器",
      description: "格式化、校验并转换常用结构化数据，全部在浏览器本地完成。",
      availableTools: "数据与转换",
      availableToolsDescription: "全部可用工具",
      toolCountLabel: "个工具",
      openTool: "打开",
      localBadge: "本地",
    },
    formats: {
      json: "JSON",
      yaml: "YAML",
      xml: "XML",
      toml: "TOML",
      ini: "INI",
      properties: "Properties",
    },
    jsonFormatter: {
      ...zhFormatterCommon,
      name: "JSON 格式化",
      description: "格式化、压缩、校验 JSON，并与其他结构化数据格式互转。",
      inputPlaceholder: "粘贴或输入 JSON…",
    },
    yamlFormatter: {
      ...zhFormatterCommon,
      name: "YAML 格式化",
      description: "格式化、校验 YAML 1.2 数据，并与其他结构化数据格式互转。",
      inputPlaceholder: "粘贴或输入 YAML…",
    },
    xmlFormatter: {
      ...zhFormatterCommon,
      name: "XML 格式化",
      description: "格式化、校验 XML 数据，并通过明确映射与其他格式互转。",
      inputPlaceholder: "粘贴或输入 XML…",
    },
    tomlFormatter: {
      ...zhFormatterCommon,
      name: "TOML 格式化",
      description: "格式化、校验 TOML 数据，并与其他结构化数据格式互转。",
      inputPlaceholder: "粘贴或输入 TOML…",
    },
    iniFormatter: {
      ...zhFormatterCommon,
      name: "INI 格式化",
      description: "格式化、校验 INI 配置，并与其他结构化数据格式互转。",
      inputPlaceholder: "粘贴或输入 INI…",
    },
    propertiesFormatter: {
      ...zhFormatterCommon,
      name: "Properties 格式化",
      description:
        "格式化、校验 Java Properties 配置，并与其他结构化数据格式互转。",
      inputPlaceholder: "粘贴或输入 Properties…",
    },
  },
  en: {
    metadata: {
      title: "IT Tools — Privacy-first developer utilities",
      description:
        "Handle common data transformations locally in your browser.",
    },
    navigation: {
      home: "Home",
      dataTools: "Data & conversion",
      openMenu: "Open navigation",
      closeMenu: "Close navigation",
      collapseSidebar: "Collapse sidebar",
      expandSidebar: "Expand sidebar",
    },
    header: {
      search: "Search tools",
      searchShortcut: "⌘ K",
      language: "Change language",
      theme: "Theme",
      light: "Light",
      dark: "Dark",
      system: "System",
    },
    search: {
      title: "Search tools",
      description: "Find a tool by name or keyword",
      placeholder: "Search JSON, YAML, XML, TOML, INI, Properties…",
      noResults: "No matching tools found",
      tools: "Tools",
    },
    home: {
      title: "Tool launcher",
      description:
        "Format, validate, and convert structured data locally in your browser.",
      availableTools: "Data & conversion",
      availableToolsDescription: "All available tools",
      toolCountLabel: "tools",
      openTool: "Open",
      localBadge: "Local",
    },
    formats: {
      json: "JSON",
      yaml: "YAML",
      xml: "XML",
      toml: "TOML",
      ini: "INI",
      properties: "Properties",
    },
    jsonFormatter: {
      ...enFormatterCommon,
      name: "JSON Formatter",
      description:
        "Format, minify, validate, and convert JSON to other structured data formats.",
      inputPlaceholder: "Paste or type JSON…",
    },
    yamlFormatter: {
      ...enFormatterCommon,
      name: "YAML Formatter",
      description:
        "Format and validate YAML 1.2, or convert it to other structured data formats.",
      inputPlaceholder: "Paste or type YAML…",
    },
    xmlFormatter: {
      ...enFormatterCommon,
      name: "XML Formatter",
      description:
        "Format and validate XML, or convert it to other formats with explicit mappings.",
      inputPlaceholder: "Paste or type XML…",
    },
    tomlFormatter: {
      ...enFormatterCommon,
      name: "TOML Formatter",
      description: "Format and validate TOML, or convert it to other formats.",
      inputPlaceholder: "Paste or type TOML…",
    },
    iniFormatter: {
      ...enFormatterCommon,
      name: "INI Formatter",
      description:
        "Format and validate INI configuration, or convert it to other structured data formats.",
      inputPlaceholder: "Paste or type INI…",
    },
    propertiesFormatter: {
      ...enFormatterCommon,
      name: "Properties Formatter",
      description:
        "Format and validate Java Properties, or convert it to other structured data formats.",
      inputPlaceholder: "Paste or type Properties…",
    },
  },
};

export function getDictionary(locale: Locale): Dictionary {
  const dictionary = dictionaries[locale];

  if (!dictionary) {
    throw new Error(`Unsupported locale: ${locale}`);
  }

  return dictionary;
}
