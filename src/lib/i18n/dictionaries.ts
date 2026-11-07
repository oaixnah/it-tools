import type { Locale } from "./config";
import type { DataFormat } from "@/lib/tools/data-format/types";
import type { ContentRecommendationKind } from "@/lib/tools/content-recommendation";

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
  sortKeys: string;
  repair: string;
  escape: string;
  unescape: string;
  validate: string;
  example: string;
  convert: string;
  targetFormat: string;
  clear: string;
  copy: string;
  download: string;
  cancel: string;
  editHistory: string;
  undo: string;
  redo: string;
  importFile: string;
  dropFile: string;
  fileRequirements: string;
  oneFileOnly: string;
  unsupportedFile: string;
  fileTooLarge: string;
  invalidUtf8: string;
  fileReadError: string;
  overwriteFileTitle: string;
  overwriteFileDescription: string;
  replaceInput: string;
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

export interface JsonExplorerDictionary {
  query: string;
  queryLabel: string;
  queryPlaceholder: string;
  textView: string;
  treeView: string;
  invalidQuery: string;
  root: string;
  expand: string;
  collapse: string;
  showMore: string;
  keys: string;
  items: string;
}

export interface DelimitedDataDictionary {
  name: string;
  description: string;
  localBadge: string;
  localDescription: string;
  input: string;
  table: string;
  output: string;
  inputPlaceholder: string;
  outputPlaceholder: string;
  preview: string;
  example: string;
  hasHeader: string;
  export: string;
  exportFormat: string;
  clear: string;
  cancel: string;
  processing: string;
  search: string;
  searchPlaceholder: string;
  deduplicate: string;
  reset: string;
  rows: string;
  page: string;
  previous: string;
  next: string;
  copy: string;
  download: string;
  copySuccess: string;
  copyError: string;
  downloadSuccess: string;
  emptyError: string;
  invalidError: string;
  unsupportedError: string;
  cancelled: string;
  noPreview: string;
  noRows: string;
  characters: string;
  line: string;
  column: string;
}

export interface DataDiffDictionary {
  name: string;
  description: string;
  localBadge: string;
  localDescription: string;
  compareMode: string;
  applyMode: string;
  modeLabel: string;
  compare: string;
  apply: string;
  cancel: string;
  processing: string;
  example: string;
  clear: string;
  swap: string;
  leftInput: string;
  rightInput: string;
  baseInput: string;
  patchInput: string;
  result: string;
  leftPlaceholder: string;
  rightPlaceholder: string;
  basePlaceholder: string;
  patchPlaceholder: string;
  outputPlaceholder: string;
  format: string;
  dataDiff: string;
  structureDiff: string;
  jsonPatch: string;
  differences: string;
  noDifferences: string;
  added: string;
  removed: string;
  changed: string;
  typeChanged: string;
  before: string;
  after: string;
  root: string;
  copy: string;
  download: string;
  copySuccess: string;
  copyError: string;
  downloadSuccess: string;
  emptyError: string;
  invalidError: string;
  invalidPatchError: string;
  unsupportedError: string;
  cancelled: string;
  editHistory: string;
  undo: string;
  redo: string;
  leftField: string;
  rightField: string;
  baseField: string;
  patchField: string;
  normalizationNotice: string;
  applyNotice: string;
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
    workflows: string;
    pro: string;
    account: string;
    help: string;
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
  pwa: {
    offline: string;
    offlineDescription: string;
    backOnline: string;
    updateAvailable: string;
    updateAction: string;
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
    favoriteTools: string;
    recentTools: string;
    clearRecent: string;
    addFavorite: string;
    removeFavorite: string;
    howItWorks: string;
    findStep: string;
    findStepDescription: string;
    runStep: string;
    runStepDescription: string;
    continueStep: string;
    continueStepDescription: string;
    taskGroups: string;
    browseAll: string;
    browseAllDescription: string;
    contentRecommendation: {
      title: string;
      description: string;
      inputLabel: string;
      placeholder: string;
      privacy: string;
      offlineNotice: string;
      clear: string;
      detected: string;
      highConfidence: string;
      mediumConfidence: string;
      sensitive: string;
      unknown: string;
      tooLarge: string;
      openWithContent: string;
      openTool: string;
      kinds: Record<ContentRecommendationKind, string>;
    };
  };
  formats: Record<DataFormat, string>;
  jsonFormatter: DataFormatterDictionary & JsonExplorerDictionary;
  yamlFormatter: DataFormatterDictionary;
  xmlFormatter: DataFormatterDictionary;
  tomlFormatter: DataFormatterDictionary;
  iniFormatter: DataFormatterDictionary;
  propertiesFormatter: DataFormatterDictionary;
  csvViewer: DelimitedDataDictionary;
  tsvViewer: DelimitedDataDictionary;
  dataDiff: DataDiffDictionary;
}

const zhFormatterCommon = {
  localBadge: "本地处理",
  localDescription: "内容仅在此设备的浏览器中处理，不会发送至服务器。",
  input: "输入",
  output: "输出",
  outputPlaceholder: "处理结果将显示在这里",
  format: "格式化",
  minify: "压缩",
  sortKeys: "排序键",
  repair: "修复",
  escape: "转义",
  unescape: "反转义",
  validate: "校验",
  example: "示例",
  convert: "转换",
  targetFormat: "目标格式",
  clear: "清空",
  copy: "复制",
  download: "下载",
  cancel: "取消",
  editHistory: "编辑历史",
  undo: "撤销",
  redo: "重做",
  importFile: "选择文件",
  dropFile: "拖放文件到这里",
  fileRequirements: "严格 UTF-8 · 最大 5 MiB · 仅当前页面内存",
  oneFileOnly: "一次只能导入一个文件。",
  unsupportedFile: "文件扩展名或 MIME 类型与当前来源格式不匹配。",
  fileTooLarge: "文件不能超过 5 MiB。",
  invalidUtf8: "文件不是有效的 UTF-8 文本。",
  fileReadError: "无法读取该文件，请重试。",
  overwriteFileTitle: "替换当前输入？",
  overwriteFileDescription:
    "导入文件将替换当前输入，并清空现有输出。此操作可以通过当前页面的撤销功能恢复。",
  replaceInput: "替换输入",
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
  sortKeys: "Sort keys",
  repair: "Repair",
  escape: "Escape",
  unescape: "Unescape",
  validate: "Validate",
  example: "Example",
  convert: "Convert",
  targetFormat: "Target format",
  clear: "Clear",
  copy: "Copy",
  download: "Download",
  cancel: "Cancel",
  editHistory: "Edit history",
  undo: "Undo",
  redo: "Redo",
  importFile: "Choose file",
  dropFile: "Drop a file here",
  fileRequirements: "Strict UTF-8 · 5 MiB maximum · current page memory only",
  oneFileOnly: "Import one file at a time.",
  unsupportedFile:
    "The file extension or MIME type does not match the current source format.",
  fileTooLarge: "The file must not exceed 5 MiB.",
  invalidUtf8: "The file is not valid UTF-8 text.",
  fileReadError: "The file could not be read. Try again.",
  overwriteFileTitle: "Replace the current input?",
  overwriteFileDescription:
    "Importing the file replaces the current input and clears the existing output. You can restore the edit through this page's undo control.",
  replaceInput: "Replace input",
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

const zhDelimitedCommon = {
  localBadge: "本地处理",
  localDescription: "内容仅在此设备的浏览器中处理，不会发送至服务器。",
  input: "输入",
  table: "表格",
  output: "输出",
  outputPlaceholder: "导出结果将显示在这里",
  preview: "预览",
  example: "示例",
  hasHeader: "首行为表头",
  export: "导出",
  exportFormat: "导出格式",
  clear: "清空",
  cancel: "取消",
  processing: "处理中…",
  search: "筛选",
  searchPlaceholder: "搜索所有单元格…",
  deduplicate: "整行去重",
  reset: "重置清洗",
  rows: "行",
  page: "页",
  previous: "上一页",
  next: "下一页",
  copy: "复制",
  download: "下载",
  copySuccess: "已复制到剪贴板",
  copyError: "复制失败，请手动复制",
  downloadSuccess: "文件已下载",
  emptyError: "请输入内容。",
  invalidError: "表格数据无效",
  unsupportedError: "无法导出该数据",
  cancelled: "处理已取消。",
  noPreview: "输入数据后点击“预览”查看表格。",
  noRows: "当前筛选条件下没有数据。",
  characters: "字符",
  line: "行",
  column: "列",
} satisfies Omit<
  DelimitedDataDictionary,
  "name" | "description" | "inputPlaceholder"
>;

const enDelimitedCommon = {
  localBadge: "Local processing",
  localDescription:
    "Content is processed only in this browser and is never sent to a server.",
  input: "Input",
  table: "Table",
  output: "Output",
  outputPlaceholder: "Your exported result will appear here",
  preview: "Preview",
  example: "Example",
  hasHeader: "First row is header",
  export: "Export",
  exportFormat: "Export format",
  clear: "Clear",
  cancel: "Cancel",
  processing: "Processing…",
  search: "Filter",
  searchPlaceholder: "Search all cells…",
  deduplicate: "Remove duplicate rows",
  reset: "Reset cleanup",
  rows: "rows",
  page: "page",
  previous: "Previous",
  next: "Next",
  copy: "Copy",
  download: "Download",
  copySuccess: "Copied to clipboard",
  copyError: "Could not copy. Please copy manually.",
  downloadSuccess: "File downloaded",
  emptyError: "Enter some content to continue.",
  invalidError: "Invalid table data",
  unsupportedError: "This data cannot be exported",
  cancelled: "Processing cancelled.",
  noPreview: "Enter data and select Preview to view the table.",
  noRows: "No rows match the current cleanup options.",
  characters: "characters",
  line: "line",
  column: "column",
} satisfies Omit<
  DelimitedDataDictionary,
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
      workflows: "已保存工作流",
      pro: "Pro 方案",
      account: "账号与设备",
      help: "帮助与反馈",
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
    pwa: {
      offline: "离线",
      offlineDescription: "网络已断开，已缓存的本地工具仍可继续使用。",
      backOnline: "网络连接已恢复。",
      updateAvailable: "新版本已就绪，请在确认可以离开当前输入后手动刷新。",
      updateAction: "刷新更新",
    },
    search: {
      title: "搜索工具",
      description: "按名称或关键词查找工具",
      placeholder:
        "搜索 JSON、YAML、XML、TOML、INI、Properties、CSV、TSV、Diff…",
      noResults: "没有找到匹配的工具",
      tools: "工具",
    },
    home: {
      title: "隐私优先的开发者工具箱",
      description:
        "在浏览器本地处理数据、代码、安全内容与文件，并把结果继续传递给下一个工具。",
      availableTools: "浏览全部工具",
      availableToolsDescription: "按分类查看完整目录",
      toolCountLabel: "个工具",
      openTool: "打开",
      localBadge: "本地",
      favoriteTools: "收藏",
      recentTools: "最近访问",
      clearRecent: "清空最近访问",
      addFavorite: "收藏工具",
      removeFavorite: "取消收藏",
      howItWorks: "三步完成任务",
      findStep: "找到工具",
      findStepDescription: "通过任务入口、分类或全局搜索快速开始。",
      runStep: "本地处理",
      runStepDescription: "绝大多数输入仅在当前设备中处理。",
      continueStep: "继续流转",
      continueStepDescription: "将文本结果直接发送给兼容工具。",
      taskGroups: "按任务开始",
      browseAll: "浏览全部工具",
      browseAllDescription: "展开 128 个本地工具的完整分类目录",
      contentRecommendation: {
        title: "从手头内容开始",
        description: "主动粘贴一段文本，立即获得适合的本地工具建议。",
        inputLabel: "需要识别的文本",
        placeholder: "粘贴 JSON、URL、JWT、CSV、YAML、PEM、.env 等…",
        privacy:
          "只分析你主动粘贴的内容；不读取剪贴板、不联网，也不写入草稿、历史或本地存储。",
        offlineNotice:
          "当前离线：建议仍可使用，但打开缓存工具会重新载入页面，因此不会携带这段内容。",
        clear: "清空内容",
        detected: "识别为",
        highConfidence: "高置信度",
        mediumConfidence: "可能匹配",
        sensitive: "可能包含敏感内容",
        unknown: "暂时无法可靠识别。你仍可使用顶部搜索按名称或关键词查找工具。",
        tooLarge: "内容超过 64 KiB，本入口不会读取或保留它。请缩小后重试。",
        openWithContent: "携带内容打开",
        openTool: "打开工具",
        kinds: {
          json: "JSON",
          jwt: "JWT / JWS",
          "database-connection": "数据库连接串",
          url: "HTTP(S) URL",
          svg: "SVG",
          xml: "XML",
          certificate: "X.509 PEM 证书",
          csr: "PKCS#10 CSR",
          "private-key": "PEM 私钥",
          dotenv: "dotenv 配置",
          curl: "cURL 命令",
          csv: "CSV 数据",
          tsv: "TSV 数据",
          "ip-cidr": "IP 地址或 CIDR",
          yaml: "YAML",
        },
      },
    },
    formats: {
      json: "JSON",
      yaml: "YAML",
      xml: "XML",
      toml: "TOML",
      ini: "INI",
      properties: "Properties",
      csv: "CSV",
      tsv: "TSV",
    },
    jsonFormatter: {
      ...zhFormatterCommon,
      name: "JSON 格式化",
      description:
        "格式化、压缩、校验、修复、排序、树形查看并使用 JSONPath 查询 JSON。",
      inputPlaceholder: "粘贴或输入 JSON…",
      query: "查询",
      queryLabel: "JSONPath 表达式",
      queryPlaceholder: "例如 $.items[*].name",
      textView: "文本",
      treeView: "树形",
      invalidQuery: "JSONPath 查询无效",
      root: "根节点",
      expand: "展开",
      collapse: "折叠",
      showMore: "显示更多",
      keys: "个键",
      items: "项",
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
    csvViewer: {
      ...zhDelimitedCommon,
      name: "CSV 查看与转换",
      description: "预览、筛选、排序、去重 CSV，并导出为常用表格格式。",
      inputPlaceholder: "粘贴或输入 CSV…",
    },
    tsvViewer: {
      ...zhDelimitedCommon,
      name: "TSV 查看与转换",
      description: "预览、筛选、排序、去重 TSV，并导出为常用表格格式。",
      inputPlaceholder: "粘贴或输入 TSV…",
    },
    dataDiff: {
      name: "数据 Diff 与 Patch",
      description:
        "比较结构化数据的值与结构，并生成或应用 RFC 6902 JSON Patch。",
      localBadge: "本地处理",
      localDescription: "内容仅在此设备的浏览器中处理，不会发送至服务器。",
      compareMode: "比较",
      applyMode: "应用 Patch",
      modeLabel: "模式",
      compare: "比较数据",
      apply: "应用 Patch",
      cancel: "取消",
      processing: "处理中…",
      example: "示例",
      clear: "清空",
      swap: "交换左右输入",
      leftInput: "左侧输入",
      rightInput: "右侧输入",
      baseInput: "基础文档",
      patchInput: "JSON Patch",
      result: "结果",
      leftPlaceholder: "粘贴或输入原始结构化数据…",
      rightPlaceholder: "粘贴或输入目标结构化数据…",
      basePlaceholder: "粘贴或输入要应用 Patch 的数据…",
      patchPlaceholder: "粘贴 RFC 6902 JSON Patch 数组…",
      outputPlaceholder: "应用结果将显示在这里",
      format: "格式",
      dataDiff: "数据差异",
      structureDiff: "结构差异",
      jsonPatch: "JSON Patch",
      differences: "项差异",
      noDifferences: "没有差异",
      added: "新增",
      removed: "删除",
      changed: "变更",
      typeChanged: "类型变更",
      before: "之前",
      after: "之后",
      root: "根节点",
      copy: "复制",
      download: "下载",
      copySuccess: "已复制到剪贴板",
      copyError: "复制失败，请手动复制",
      downloadSuccess: "文件已下载",
      emptyError: "请输入内容。",
      invalidError: "输入格式无效",
      invalidPatchError: "JSON Patch 无效",
      unsupportedError: "基础格式无法表示 Patch 结果",
      cancelled: "处理已取消。",
      editHistory: "编辑历史",
      undo: "撤销",
      redo: "重做",
      leftField: "左侧输入",
      rightField: "右侧输入",
      baseField: "基础文档",
      patchField: "JSON Patch",
      normalizationNotice:
        "比较基于解析后的数据语义；空白、注释和键顺序不会参与比较。INI 与 Properties 值按字符串处理，XML 使用明确的属性与文本映射。",
      applyNotice: "结果会重新序列化为基础文档格式，原始注释和排版可能丢失。",
      characters: "字符",
      line: "行",
      column: "列",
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
      workflows: "Saved workflows",
      pro: "Pro plans",
      account: "Account & devices",
      help: "Help & feedback",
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
    pwa: {
      offline: "Offline",
      offlineDescription:
        "You are offline. Cached local tools remain available.",
      backOnline: "You are back online.",
      updateAvailable:
        "A new version is ready. Refresh when it is safe to leave your current input.",
      updateAction: "Refresh",
    },
    search: {
      title: "Search tools",
      description: "Find a tool by name or keyword",
      placeholder:
        "Search JSON, YAML, XML, TOML, INI, Properties, CSV, TSV, Diff…",
      noResults: "No matching tools found",
      tools: "Tools",
    },
    home: {
      title: "Privacy-first developer toolbox",
      description:
        "Process data, code, sensitive content, and files locally in your browser, then continue results into the next tool.",
      availableTools: "Browse all tools",
      availableToolsDescription: "Explore the complete catalog by category",
      toolCountLabel: "tools",
      openTool: "Open",
      localBadge: "Local",
      favoriteTools: "Favorites",
      recentTools: "Recently visited",
      clearRecent: "Clear recent",
      addFavorite: "Add to favorites",
      removeFavorite: "Remove from favorites",
      howItWorks: "Complete a task in three steps",
      findStep: "Find a tool",
      findStepDescription:
        "Start from a task, browse a category, or use global search.",
      runStep: "Run locally",
      runStepDescription:
        "Most inputs are processed only on the current device.",
      continueStep: "Continue the flow",
      continueStepDescription:
        "Send text results directly into a compatible next tool.",
      taskGroups: "Start by task",
      browseAll: "Browse all tools",
      browseAllDescription: "Expand the full catalog of 128 local tools",
      contentRecommendation: {
        title: "Start from content you have",
        description:
          "Paste text intentionally to get immediate recommendations for local tools.",
        inputLabel: "Text to recognize",
        placeholder: "Paste JSON, a URL, JWT, CSV, YAML, PEM, .env, and more…",
        privacy:
          "Only content you paste is analyzed. The app does not read your clipboard, connect to the network, or write this content to drafts, history, or local storage.",
        offlineNotice:
          "You are offline. Recommendations still work, but opening a cached tool reloads the page, so this content will not be carried across.",
        clear: "Clear content",
        detected: "Detected as",
        highConfidence: "High confidence",
        mediumConfidence: "Possible match",
        sensitive: "May contain sensitive content",
        unknown:
          "No reliable match yet. You can still use search in the header to find a tool by name or keyword.",
        tooLarge:
          "Content exceeds 64 KiB. This entry point will not read or retain it. Reduce the input and try again.",
        openWithContent: "Open with content",
        openTool: "Open tool",
        kinds: {
          json: "JSON",
          jwt: "JWT / JWS",
          "database-connection": "Database connection string",
          url: "HTTP(S) URL",
          svg: "SVG",
          xml: "XML",
          certificate: "X.509 PEM certificate",
          csr: "PKCS#10 CSR",
          "private-key": "PEM private key",
          dotenv: "dotenv configuration",
          curl: "cURL command",
          csv: "CSV data",
          tsv: "TSV data",
          "ip-cidr": "IP address or CIDR",
          yaml: "YAML",
        },
      },
    },
    formats: {
      json: "JSON",
      yaml: "YAML",
      xml: "XML",
      toml: "TOML",
      ini: "INI",
      properties: "Properties",
      csv: "CSV",
      tsv: "TSV",
    },
    jsonFormatter: {
      ...enFormatterCommon,
      name: "JSON Formatter",
      description:
        "Format, validate, repair, sort, explore, and query JSON with JSONPath.",
      inputPlaceholder: "Paste or type JSON…",
      query: "Query",
      queryLabel: "JSONPath expression",
      queryPlaceholder: "For example, $.items[*].name",
      textView: "Text",
      treeView: "Tree",
      invalidQuery: "Invalid JSONPath query",
      root: "Root",
      expand: "Expand",
      collapse: "Collapse",
      showMore: "Show more",
      keys: "keys",
      items: "items",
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
    csvViewer: {
      ...enDelimitedCommon,
      name: "CSV Viewer & Converter",
      description:
        "Preview, filter, sort, deduplicate, and export CSV table data.",
      inputPlaceholder: "Paste or type CSV…",
    },
    tsvViewer: {
      ...enDelimitedCommon,
      name: "TSV Viewer & Converter",
      description:
        "Preview, filter, sort, deduplicate, and export TSV table data.",
      inputPlaceholder: "Paste or type TSV…",
    },
    dataDiff: {
      name: "Data Diff & Patch",
      description:
        "Compare structured data values and shapes, then generate or apply RFC 6902 JSON Patch.",
      localBadge: "Local processing",
      localDescription:
        "Content is processed only in this browser and is never sent to a server.",
      compareMode: "Compare",
      applyMode: "Apply patch",
      modeLabel: "mode",
      compare: "Compare data",
      apply: "Apply patch",
      cancel: "Cancel",
      processing: "Processing…",
      example: "Example",
      clear: "Clear",
      swap: "Swap left and right inputs",
      leftInput: "Left input",
      rightInput: "Right input",
      baseInput: "Base document",
      patchInput: "JSON Patch",
      result: "Result",
      leftPlaceholder: "Paste or type the original structured data…",
      rightPlaceholder: "Paste or type the target structured data…",
      basePlaceholder: "Paste or type data to patch…",
      patchPlaceholder: "Paste an RFC 6902 JSON Patch array…",
      outputPlaceholder: "Your patched result will appear here",
      format: "Format",
      dataDiff: "Data diff",
      structureDiff: "Structure diff",
      jsonPatch: "JSON Patch",
      differences: "differences",
      noDifferences: "No differences",
      added: "Added",
      removed: "Removed",
      changed: "Changed",
      typeChanged: "Type changed",
      before: "Before",
      after: "After",
      root: "Root",
      copy: "Copy",
      download: "Download",
      copySuccess: "Copied to clipboard",
      copyError: "Could not copy. Please copy manually.",
      downloadSuccess: "File downloaded",
      emptyError: "Enter some content to continue.",
      invalidError: "Invalid input format",
      invalidPatchError: "Invalid JSON Patch",
      unsupportedError: "The base format cannot represent the patched result",
      cancelled: "Processing cancelled.",
      editHistory: "Edit history",
      undo: "Undo",
      redo: "Redo",
      leftField: "Left input",
      rightField: "Right input",
      baseField: "Base document",
      patchField: "JSON Patch",
      normalizationNotice:
        "Comparison uses parsed data semantics; whitespace, comments, and object key order are ignored. INI and Properties values stay strings, and XML uses explicit attribute and text mappings.",
      applyNotice:
        "The result is serialized back to the base format, so original comments and formatting may be lost.",
      characters: "characters",
      line: "line",
      column: "column",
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
