import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface SitemapWorkbenchCopy {
  generate: string;
  analyze: string;
  sample: string;
  clear: string;
  generator: string;
  source: string;
  output: string;
  urlset: string;
  index: string;
  entry: string;
  location: string;
  lastmod: string;
  changefreq: string;
  priority: string;
  optional: string;
  addEntry: string;
  removeEntry: string;
  diagnostics: string;
  noDiagnostics: string;
  preview: string;
  entries: string;
  extensions: string;
  type: string;
  copy: string;
  download: string;
  downloaded: string;
  empty: string;
  privacy: string;
  boundary: string;
  sourceRequired: string;
  generationRequired: string;
  tooLarge: string;
  invalidLocation: string;
  invalidDate: string;
  invalidPriority: string;
}

export type SitemapWorkbenchDiagnosticCopy = Record<string, string>;

type SitemapWorkbenchCopyBundle = {
  ui: SitemapWorkbenchCopy;
  diagnostics: SitemapWorkbenchDiagnosticCopy;
};

const zh: SitemapWorkbenchCopyBundle = {
  ui: {
    generate: "生成 Sitemap XML",
    analyze: "分析 Sitemap XML",
    sample: "载入示例",
    clear: "清空",
    generator: "结构化生成器",
    source: "Sitemap XML 源码",
    output: "规范化 Sitemap XML",
    urlset: "URL Sitemap",
    index: "Sitemap 索引",
    entry: "条目",
    location: "绝对 URL",
    lastmod: "最后修改时间",
    changefreq: "更新频率",
    priority: "优先级",
    optional: "可选",
    addEntry: "添加条目",
    removeEntry: "移除条目",
    diagnostics: "诊断",
    noDiagnostics: "未发现本地结构问题。",
    preview: "条目预览",
    entries: "条目数",
    extensions: "扩展数",
    type: "文档类型",
    copy: "复制 Sitemap XML",
    download: "下载 Sitemap XML",
    downloaded: "已开始下载",
    empty: "使用结构化生成器或粘贴 Sitemap XML 源码后进行分析。",
    privacy:
      "生成、解析和诊断均在当前浏览器完成；不会抓取、提交或访问任何输入 URL。",
    boundary:
      "版本 1 覆盖 Sitemap 核心 XML；单文件最多 50,000 条和 50 MiB。Sitemap 不保证抓取或收录，Google 会忽略 changefreq 和 priority。",
    sourceRequired: "请输入 Sitemap XML 源码。",
    generationRequired: "至少需要一个 Sitemap 条目。",
    tooLarge: "源码不得超过 5 MiB UTF-8 文本，且单文件最多 50,000 条。",
    invalidLocation: "URL 必须是少于 2,048 个字符的绝对 HTTP 或 HTTPS 地址。",
    invalidDate: "日期必须是 YYYY-MM-DD 或带时区的 W3C 日期时间。",
    invalidPriority: "优先级必须是 0.0 到 1.0 的小数。",
  },
  diagnostics: {
    EXTENSION_ELEMENT: "已保留命名空间扩展，但不会对其结构进行校验。",
    UNKNOWN_CORE_ELEMENT: "当前 Sitemap 文档类型不支持该核心元素。",
    INVALID_ENTRY: "每个 Sitemap 条目必须是 XML 元素。",
    DUPLICATE_ELEMENT: "同一条目中的核心元素只能出现一次。",
    MISSING_LOCATION: "每个 Sitemap 条目必须包含一个 loc 元素。",
    INVALID_LOCATION: "URL 必须是少于 2,048 个字符的绝对 HTTP 或 HTTPS 地址。",
    INVALID_LASTMOD: "日期必须是 YYYY-MM-DD 或带时区的 W3C 日期时间。",
    INVALID_CHANGEFREQ: "更新频率不是 Sitemap 协议支持的值。",
    INVALID_PRIORITY: "优先级必须是 0.0 到 1.0 的小数。",
    EMPTY_DOCUMENT: "Sitemap 文档不包含任何条目。",
    DUPLICATE_LOCATION: "重复 URL 可以移除而不改变 Sitemap。",
    MIXED_HOSTS: "URL Sitemap 中的所有 URL 必须使用同一主机。",
  },
};

const en: SitemapWorkbenchCopyBundle = {
  ui: {
    generate: "Generate Sitemap XML",
    analyze: "Analyze Sitemap XML",
    sample: "Load sample",
    clear: "Clear",
    generator: "Structured generator",
    source: "Sitemap XML source",
    output: "Normalized Sitemap XML",
    urlset: "URL Sitemap",
    index: "Sitemap Index",
    entry: "Entry",
    location: "Absolute URL",
    lastmod: "Last modified",
    changefreq: "Change frequency",
    priority: "Priority",
    optional: "optional",
    addEntry: "Add entry",
    removeEntry: "Remove entry",
    diagnostics: "Diagnostics",
    noDiagnostics: "No local structural issues.",
    preview: "Entry preview",
    entries: "Entries",
    extensions: "Extensions",
    type: "Document type",
    copy: "Copy Sitemap XML",
    download: "Download Sitemap XML",
    downloaded: "Download started",
    empty:
      "Use the structured generator or paste Sitemap XML source, then analyze it.",
    privacy:
      "Generation, parsing, and diagnostics stay in this browser; input URLs are never fetched, submitted, or visited.",
    boundary:
      "Version 1 covers core Sitemap XML with 50,000-entry and 50 MiB protocol limits. Sitemaps do not guarantee crawling or indexing, and Google ignores changefreq and priority.",
    sourceRequired: "Enter Sitemap XML source.",
    generationRequired: "At least one Sitemap entry is required.",
    tooLarge:
      "Source must not exceed 5 MiB of UTF-8 text and a file cannot exceed 50,000 entries.",
    invalidLocation:
      "URLs must be absolute HTTP or HTTPS locations shorter than 2,048 characters.",
    invalidDate: "Dates must be YYYY-MM-DD or W3C date-times with a timezone.",
    invalidPriority: "Priority must be a decimal value from 0.0 to 1.0.",
  },
  diagnostics: {
    EXTENSION_ELEMENT:
      "Namespace extensions are preserved but their structure is not validated.",
    UNKNOWN_CORE_ELEMENT:
      "This core element is not supported for the current Sitemap document kind.",
    INVALID_ENTRY: "Each Sitemap entry must be an XML element.",
    DUPLICATE_ELEMENT:
      "Core elements within the same entry may only appear once.",
    MISSING_LOCATION: "Each Sitemap entry must contain one loc element.",
    INVALID_LOCATION:
      "URL must be an absolute HTTP or HTTPS location shorter than 2,048 characters.",
    INVALID_LASTMOD:
      "Dates must be YYYY-MM-DD or W3C date-times with a timezone.",
    INVALID_CHANGEFREQ:
      "The change frequency is not supported by the Sitemap protocol.",
    INVALID_PRIORITY: "Priority must be a decimal value from 0.0 to 1.0.",
    EMPTY_DOCUMENT: "The Sitemap document contains no entries.",
    DUPLICATE_LOCATION:
      "The duplicate URL can be removed without changing the Sitemap.",
    MIXED_HOSTS: "All URLs in a URL Sitemap must use the same host.",
  },
};

export const sitemapWorkbenchCopyBundle: LocalizedCopy<SitemapWorkbenchCopyBundle> =
  {
    zh,
    en,
  };

export function sitemapWorkbenchCopyFor(locale: Locale): SitemapWorkbenchCopy {
  return localizedCopy(locale, sitemapWorkbenchCopyBundle).ui;
}

export function sitemapWorkbenchDiagnosticCopyFor(
  locale: Locale,
): SitemapWorkbenchDiagnosticCopy {
  return localizedCopy(locale, sitemapWorkbenchCopyBundle).diagnostics;
}
