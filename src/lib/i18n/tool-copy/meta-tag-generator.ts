import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface MetaTagGeneratorCopy {
  generate: string;
  sample: string;
  clear: string;
  input: string;
  output: string;
  title: string;
  titlePlaceholder: string;
  description: string;
  descriptionPlaceholder: string;
  canonicalUrl: string;
  siteName: string;
  pageType: string;
  website: string;
  article: string;
  language: string;
  languagePlaceholder: string;
  imageUrl: string;
  twitterCard: string;
  summary: string;
  summaryLarge: string;
  twitterAccount: string;
  accountPlaceholder: string;
  titleCount: string;
  descriptionCount: string;
  heuristic: string;
  privacy: string;
  empty: string;
  diagnostics: string;
  noDiagnostics: string;
  warning: string;
  preview: string;
  previewNotice: string;
  imagePlaceholder: string;
  copyHtml: string;
  downloadHtml: string;
  downloaded: string;
  titleRequired: string;
  canonicalInvalid: string;
  imageInvalid: string;
  unsupported: string;
}

export interface MetaTagGeneratorDiagnosticCopy {
  titleOver: string;
  descriptionOver: string;
}

export interface MetaTagGeneratorSampleCopy {
  title: string;
  description: string;
  language: string;
  canonicalUrl: string;
}

type MetaTagGeneratorCopyBundle = {
  ui: MetaTagGeneratorCopy;
  diagnostics: MetaTagGeneratorDiagnosticCopy;
  samples: MetaTagGeneratorSampleCopy;
};

const zh: MetaTagGeneratorCopyBundle = {
  ui: {
    generate: "生成标签",
    sample: "载入示例",
    clear: "清空",
    input: "页面元数据",
    output: "生成的 HTML",
    title: "页面标题",
    titlePlaceholder: "例如 本地开发工具集",
    description: "页面描述（可选）",
    descriptionPlaceholder: "简要说明页面提供的内容。",
    canonicalUrl: "规范 URL（可选）",
    siteName: "站点名称（可选）",
    pageType: "页面类型",
    website: "网站",
    article: "文章",
    language: "Open Graph 语言（可选）",
    languagePlaceholder: "例如 zh_CN",
    imageUrl: "分享图片 URL（可选）",
    twitterCard: "Twitter Card 类型",
    summary: "摘要卡片",
    summaryLarge: "大图摘要卡片",
    twitterAccount: "Twitter 账号（可选）",
    accountPlaceholder: "@example",
    titleCount: "标题字符",
    descriptionCount: "描述字符",
    heuristic:
      "60/160 字符仅为版本 1 本地启发式提示，不承诺排名或平台截断行为。",
    privacy:
      "全部处理均在当前浏览器中完成。预览不会加载分享图片或访问填写的 URL。",
    empty: "填写标题并生成后，将在这里显示 HTML、诊断与安全预览。",
    diagnostics: "诊断",
    noDiagnostics: "未触发长度启发式提示。",
    warning: "提示",
    preview: "本地启发式预览",
    previewNotice:
      "此预览只模拟信息层级，不代表搜索或社交平台的实际像素、截断或抓取结果。",
    imagePlaceholder: "远程图片安全占位",
    copyHtml: "复制 HTML",
    downloadHtml: "下载 HTML",
    downloaded: "已开始下载",
    titleRequired: "请输入页面标题。",
    canonicalInvalid: "规范 URL 必须是绝对 HTTP 或 HTTPS URL。",
    imageInvalid: "分享图片 URL 必须是绝对 HTTP 或 HTTPS URL。",
    unsupported: "所选配置不受支持。",
  },
  diagnostics: {
    titleOver: "标题超过 {maximum} 字符启发式建议。",
    descriptionOver: "描述超过 {maximum} 字符启发式建议。",
  },
  samples: {
    title: "浏览器本地开发工具集",
    description: "无需上传数据，即可格式化、分析和转换开发者内容。",
    language: "zh_CN",
    canonicalUrl: "https://example.com/zh/tools",
  },
};

const en: MetaTagGeneratorCopyBundle = {
  ui: {
    generate: "Generate tags",
    sample: "Load sample",
    clear: "Clear",
    input: "Page metadata",
    output: "Generated HTML",
    title: "Page title",
    titlePlaceholder: "For example, Local developer tools",
    description: "Page description (optional)",
    descriptionPlaceholder: "Briefly explain what the page offers.",
    canonicalUrl: "Canonical URL (optional)",
    siteName: "Site name (optional)",
    pageType: "Page type",
    website: "Website",
    article: "Article",
    language: "Open Graph locale (optional)",
    languagePlaceholder: "For example, en_US",
    imageUrl: "Share image URL (optional)",
    twitterCard: "Twitter Card type",
    summary: "Summary",
    summaryLarge: "Summary with large image",
    twitterAccount: "Twitter account (optional)",
    accountPlaceholder: "@example",
    titleCount: "Title characters",
    descriptionCount: "Description characters",
    heuristic:
      "The 60/160 character checks are local version 1 heuristics, not ranking or platform-truncation guarantees.",
    privacy:
      "Everything stays in this browser. The preview never loads the share image or visits entered URLs.",
    empty:
      "Enter a title and generate to see HTML, diagnostics, and a safe preview.",
    diagnostics: "Diagnostics",
    noDiagnostics: "No length heuristic warnings.",
    warning: "Warning",
    preview: "Local heuristic preview",
    previewNotice:
      "This preview only simulates information hierarchy; it does not represent actual platform pixels, truncation, or fetch results.",
    imagePlaceholder: "Safe remote-image placeholder",
    copyHtml: "Copy HTML",
    downloadHtml: "Download HTML",
    downloaded: "Download started",
    titleRequired: "Enter a page title.",
    canonicalInvalid: "Canonical URL must be an absolute HTTP or HTTPS URL.",
    imageInvalid: "Share image URL must be an absolute HTTP or HTTPS URL.",
    unsupported: "The selected setting is unsupported.",
  },
  diagnostics: {
    titleOver:
      "Title exceeds the {maximum}-character heuristic recommendation.",
    descriptionOver:
      "Description exceeds the {maximum}-character heuristic recommendation.",
  },
  samples: {
    title: "Local developer tools",
    description:
      "Format, inspect, and convert developer data without uploading it.",
    language: "en_US",
    canonicalUrl: "https://example.com/en/tools",
  },
};

export const metaTagGeneratorCopyBundle: LocalizedCopy<MetaTagGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function metaTagGeneratorCopyFor(locale: Locale): MetaTagGeneratorCopy {
  return localizedCopy(locale, metaTagGeneratorCopyBundle).ui;
}

export function metaTagGeneratorDiagnosticCopyFor(
  locale: Locale,
): MetaTagGeneratorDiagnosticCopy {
  return localizedCopy(locale, metaTagGeneratorCopyBundle).diagnostics;
}

export function metaTagGeneratorSampleCopyFor(
  locale: Locale,
): MetaTagGeneratorSampleCopy {
  return localizedCopy(locale, metaTagGeneratorCopyBundle).samples;
}
