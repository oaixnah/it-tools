import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CacheControlAnalyzerCopy {
  context: string;
  request: string;
  response: string;
  headers: string;
  placeholder: string;
  analyze: string;
  sample: string;
  clear: string;
  input: string;
  result: string;
  privateCache: string;
  sharedCache: string;
  store: string;
  reuse: string;
  freshness: string;
  seconds: string;
  yes: string;
  no: string;
  none: string;
  directives: string;
  warnings: string;
  noWarnings: string;
  empty: string;
  notice: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface CacheControlAnalyzerErrorCopy {
  emptyInput: string;
  invalidInput: string;
}

type CacheControlAnalyzerCopyBundle = {
  ui: CacheControlAnalyzerCopy;
  errors: CacheControlAnalyzerErrorCopy;
};

const zh: CacheControlAnalyzerCopyBundle = {
  ui: {
    context: "消息语境",
    request: "请求策略",
    response: "响应策略",
    headers: "包含 Cache-Control 的 HTTP 字段",
    placeholder: "Cache-Control: private, max-age=300",
    analyze: "分析",
    sample: "载入示例",
    clear: "清空",
    input: "策略输入",
    result: "缓存结论",
    privateCache: "私有缓存",
    sharedCache: "共享缓存",
    store: "允许存储",
    reuse: "无需验证即可复用",
    freshness: "显式新鲜期",
    seconds: "秒",
    yes: "是",
    no: "否",
    none: "无",
    directives: "指令",
    warnings: "警告",
    noWarnings: "未发现指令警告。",
    empty: "输入 Cache-Control 字段并运行后，将在这里显示私有与共享缓存结论。",
    notice:
      "依据 RFC 9111 解释显式策略；不模拟启发式新鲜期、CDN 扩展、网络重新验证或具体浏览器缓存。",
    copyReport: "复制报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
  },
  errors: {
    emptyInput: "请输入至少一个 Cache-Control 字段。",
    invalidInput: "Cache-Control 输入无效；请检查字段和指令语法。",
  },
};

const en: CacheControlAnalyzerCopyBundle = {
  ui: {
    context: "Message context",
    request: "Request policy",
    response: "Response policy",
    headers: "HTTP fields containing Cache-Control",
    placeholder: "Cache-Control: private, max-age=300",
    analyze: "Analyze",
    sample: "Load sample",
    clear: "Clear",
    input: "Policy input",
    result: "Cache conclusions",
    privateCache: "Private cache",
    sharedCache: "Shared cache",
    store: "Storage allowed",
    reuse: "Reusable without validation",
    freshness: "Explicit freshness",
    seconds: "seconds",
    yes: "Yes",
    no: "No",
    none: "None",
    directives: "Directives",
    warnings: "Warnings",
    noWarnings: "No directive warnings found.",
    empty:
      "Enter Cache-Control fields and run the analyzer to compare private and shared caches.",
    notice:
      "Interprets explicit RFC 9111 policy without simulating heuristic freshness, CDN extensions, network revalidation, or a specific browser cache.",
    copyReport: "Copy report",
    downloadReport: "Download report",
    downloaded: "Download started",
  },
  errors: {
    emptyInput: "Enter at least one Cache-Control field.",
    invalidInput:
      "Invalid Cache-Control input; check the fields and directive syntax.",
  },
};

export const cacheControlAnalyzerCopyBundle: LocalizedCopy<CacheControlAnalyzerCopyBundle> =
  {
    zh,
    en,
  };

export function cacheControlAnalyzerCopyFor(
  locale: Locale,
): CacheControlAnalyzerCopy {
  return localizedCopy(locale, cacheControlAnalyzerCopyBundle).ui;
}

export function cacheControlAnalyzerErrorCopyFor(
  locale: Locale,
): CacheControlAnalyzerErrorCopy {
  return localizedCopy(locale, cacheControlAnalyzerCopyBundle).errors;
}
