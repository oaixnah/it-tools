import type { ContentRecommendationKind } from "@/lib/tools/content-recommendation";
import type { Locale } from "../config";

export interface CoreDictionary {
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
    primary: string;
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
  layout: {
    toolShell: {
      moreActions: string;
      relatedTools: string;
    };
    notFound: {
      title: string;
      description: string;
      home: string;
    };
  };
}

const zh: CoreDictionary = {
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
    primary: "主导航",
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
    placeholder: "搜索 JSON、YAML、XML、TOML、INI、Properties、CSV、TSV、Diff…",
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
    browseAllDescription: "展开完整工具分类目录",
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
  layout: {
    toolShell: {
      moreActions: "更多操作",
      relatedTools: "相关工具",
    },
    notFound: {
      title: "页面未找到",
      description: "你访问的页面不存在。",
      home: "返回首页",
    },
  },
};

const en: CoreDictionary = {
  metadata: {
    title: "IT Tools — Privacy-first developer utilities",
    description: "Handle common data transformations locally in your browser.",
  },
  navigation: {
    home: "Home",
    workflows: "Saved workflows",
    pro: "Pro plans",
    account: "Account & devices",
    help: "Help & feedback",
    dataTools: "Data & conversion",
    primary: "Primary navigation",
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
    runStepDescription: "Most inputs are processed only on the current device.",
    continueStep: "Continue the flow",
    continueStepDescription:
      "Send text results directly into a compatible next tool.",
    taskGroups: "Start by task",
    browseAll: "Browse all tools",
    browseAllDescription: "Expand the full tool catalog",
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
  layout: {
    toolShell: {
      moreActions: "More actions",
      relatedTools: "Related tools",
    },
    notFound: {
      title: "Page not found",
      description: "The page you requested does not exist.",
      home: "Return home",
    },
  },
};

export const coreDictionaries: Record<Locale, CoreDictionary> = { zh, en };

// Keyed by target locale: the English UI displays the Chinese glyph.
export const languageBadgeCopy = {
  zh: "中",
  en: "EN",
} as const satisfies Record<Locale, string>;
