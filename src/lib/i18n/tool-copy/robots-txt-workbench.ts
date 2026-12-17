import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface RobotsTxtWorkbenchCopy {
  generate: string;
  analyze: string;
  sample: string;
  clear: string;
  generator: string;
  source: string;
  output: string;
  group: string;
  userAgent: string;
  rule: string;
  path: string;
  sitemap: string;
  addGroup: string;
  removeGroup: string;
  addAgent: string;
  removeAgent: string;
  addRule: string;
  removeRule: string;
  addSitemap: string;
  removeSitemap: string;
  allow: string;
  disallow: string;
  diagnostics: string;
  noDiagnostics: string;
  preview: string;
  agents: string;
  rules: string;
  sitemaps: string;
  extensions: string;
  groups: string;
  copy: string;
  download: string;
  downloaded: string;
  empty: string;
  privacy: string;
  boundary: string;
  sourceRequired: string;
  tooLarge: string;
  invalidAgent: string;
  invalidSitemap: string;
  generationRequired: string;
}

export type RobotsTxtWorkbenchDiagnosticCopy = Record<string, string>;

type RobotsTxtWorkbenchCopyBundle = {
  ui: RobotsTxtWorkbenchCopy;
  diagnostics: RobotsTxtWorkbenchDiagnosticCopy;
};

const zh: RobotsTxtWorkbenchCopyBundle = {
  ui: {
    generate: "生成 robots.txt",
    analyze: "分析 robots.txt",
    sample: "载入示例",
    clear: "清空",
    generator: "结构化生成器",
    source: "robots.txt 源码",
    output: "规范化 robots.txt",
    group: "分组",
    userAgent: "User-agent",
    rule: "规则",
    path: "路径模式",
    sitemap: "Sitemap",
    addGroup: "添加分组",
    removeGroup: "移除分组",
    addAgent: "添加 User-agent",
    removeAgent: "移除 User-agent",
    addRule: "添加规则",
    removeRule: "移除规则",
    addSitemap: "添加 Sitemap",
    removeSitemap: "移除 Sitemap",
    allow: "Allow",
    disallow: "Disallow",
    diagnostics: "诊断",
    noDiagnostics: "未发现本地结构问题。",
    preview: "分组预览",
    agents: "代理",
    rules: "规则",
    sitemaps: "Sitemaps",
    extensions: "扩展",
    groups: "分组",
    copy: "复制 robots.txt",
    download: "下载 robots.txt",
    downloaded: "已开始下载",
    empty: "使用结构化生成器或粘贴 robots.txt 源码后进行分析。",
    privacy:
      "生成、解析和诊断均在当前浏览器完成；不会访问 Sitemap、Host 或任何输入 URL。",
    boundary:
      "版本 1 以 RFC 9309 核心为准；扩展支持因爬虫而异。robots.txt 不是访问控制，也可能公开敏感路径。",
    sourceRequired: "请输入 robots.txt 源码。",
    tooLarge: "源码不得超过 512 KiB UTF-8 文本。",
    invalidAgent: "User-agent 只能包含字母、下划线、连字符或单个星号。",
    invalidSitemap: "Sitemap 必须是绝对 HTTP 或 HTTPS URL。",
    generationRequired: "每个分组至少需要一个 User-agent。",
  },
  diagnostics: {
    MALFORMED_RECORD: "记录必须使用冒号分隔指令和值。",
    EMPTY_DIRECTIVE: "指令名称不能为空。",
    EMPTY_USER_AGENT: "User-agent 值不能为空。",
    INVALID_USER_AGENT: "User-agent 只能包含字母、下划线、连字符或单个星号。",
    RULE_OUTSIDE_GROUP:
      "User-agent 分组之外的 Allow 和 Disallow 记录会被忽略。",
    EMPTY_RULE: "空规则没有实际效果。",
    INVALID_RULE_PATTERN:
      "规则模式必须以 / 或 * 开头，且不能包含空格或控制字符。",
    INVALID_SITEMAP_URL: "Sitemap 必须是绝对 HTTP 或 HTTPS URL。",
    NONSTANDARD_DIRECTIVE:
      "该指令不属于 RFC 9309 核心，不同爬虫的支持可能不同。",
    UNKNOWN_DIRECTIVE: "版本 1 的离线规则无法识别该指令。",
    EMPTY_GROUP: "没有规则的分组会隐式允许全部抓取。",
    DUPLICATE_RULE: "重复规则可以移除而不改变行为。",
    ALL_CRAWLERS_BLOCKED: "该分组要求所有未匹配的爬虫避开整个站点。",
  },
};

const en: RobotsTxtWorkbenchCopyBundle = {
  ui: {
    generate: "Generate robots.txt",
    analyze: "Analyze robots.txt",
    sample: "Load sample",
    clear: "Clear",
    generator: "Structured generator",
    source: "robots.txt source",
    output: "Normalized robots.txt",
    group: "Group",
    userAgent: "User-agent",
    rule: "Rule",
    path: "Path pattern",
    sitemap: "Sitemap",
    addGroup: "Add group",
    removeGroup: "Remove group",
    addAgent: "Add user agent",
    removeAgent: "Remove user agent",
    addRule: "Add rule",
    removeRule: "Remove rule",
    addSitemap: "Add sitemap",
    removeSitemap: "Remove sitemap",
    allow: "Allow",
    disallow: "Disallow",
    diagnostics: "Diagnostics",
    noDiagnostics: "No local structural issues.",
    preview: "Group preview",
    agents: "Agents",
    rules: "Rules",
    sitemaps: "Sitemaps",
    extensions: "Extensions",
    groups: "Groups",
    copy: "Copy robots.txt",
    download: "Download robots.txt",
    downloaded: "Download started",
    empty:
      "Use the structured generator or paste robots.txt source, then analyze it.",
    privacy:
      "Generation, parsing, and diagnostics stay in this browser; Sitemap, Host, and other input URLs are never fetched.",
    boundary:
      "Version 1 follows the RFC 9309 core; extension support varies by crawler. robots.txt is not access control and can expose sensitive paths.",
    sourceRequired: "Enter robots.txt source.",
    tooLarge: "Source must not exceed 512 KiB of UTF-8 text.",
    invalidAgent:
      "User-agent tokens may contain letters, underscores, hyphens, or a single wildcard.",
    invalidSitemap: "Sitemap must be an absolute HTTP or HTTPS URL.",
    generationRequired: "Each group requires at least one user agent.",
  },
  diagnostics: {
    MALFORMED_RECORD:
      "Records must separate the directive and value with a colon.",
    EMPTY_DIRECTIVE: "The directive name cannot be empty.",
    EMPTY_USER_AGENT: "The User-agent value cannot be empty.",
    INVALID_USER_AGENT:
      "User-agent may only contain letters, underscores, hyphens, or a single asterisk.",
    RULE_OUTSIDE_GROUP:
      "Allow and Disallow records outside a User-agent group are ignored.",
    EMPTY_RULE: "An empty rule has no effect.",
    INVALID_RULE_PATTERN:
      "Rule patterns must start with / or * and cannot contain spaces or control characters.",
    INVALID_SITEMAP_URL: "Sitemap must be an absolute HTTP or HTTPS URL.",
    NONSTANDARD_DIRECTIVE:
      "This directive is outside the RFC 9309 core and crawler support may vary.",
    UNKNOWN_DIRECTIVE:
      "Version 1 offline rules cannot recognize this directive.",
    EMPTY_GROUP: "A group without rules implicitly allows all crawling.",
    DUPLICATE_RULE:
      "The duplicate rule can be removed without changing behavior.",
    ALL_CRAWLERS_BLOCKED:
      "This group asks all unmatched crawlers to avoid the entire site.",
  },
};

export const robotsTxtWorkbenchCopyBundle: LocalizedCopy<RobotsTxtWorkbenchCopyBundle> =
  {
    zh,
    en,
  };

export function robotsTxtWorkbenchCopyFor(
  locale: Locale,
): RobotsTxtWorkbenchCopy {
  return localizedCopy(locale, robotsTxtWorkbenchCopyBundle).ui;
}

export function robotsTxtWorkbenchDiagnosticCopyFor(
  locale: Locale,
): RobotsTxtWorkbenchDiagnosticCopy {
  return localizedCopy(locale, robotsTxtWorkbenchCopyBundle).diagnostics;
}
