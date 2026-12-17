import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface HttpHeaderAnalyzerCopy {
  headers: string;
  requestUrl: string;
  requestUrlPlaceholder: string;
  placeholder: string;
  analyze: string;
  clear: string;
  sample: string;
  input: string;
  result: string;
  fields: string;
  cookies: string;
  warnings: string;
  noWarnings: string;
  empty: string;
  notice: string;
  hidden: string;
  reveal: string;
  hide: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  invalid: string;
  tooLarge: string;
}

export interface HttpHeaderAnalyzerErrorCopy {
  emptyInput: string;
  invalidRequestUrl: string;
  foldedHeader: string;
  fallback: string;
}

type HttpHeaderAnalyzerCopyBundle = {
  ui: HttpHeaderAnalyzerCopy;
  errors: HttpHeaderAnalyzerErrorCopy;
};

const zh: HttpHeaderAnalyzerCopyBundle = {
  ui: {
    headers: "HTTP 字段段",
    requestUrl: "请求 URL（可选）",
    requestUrlPlaceholder: "https://api.example.com/path",
    placeholder: "粘贴请求或响应起始行与字段；不包含消息体",
    analyze: "分析",
    clear: "清空",
    sample: "载入示例",
    input: "输入",
    result: "分析结果",
    fields: "字段",
    cookies: "Cookie",
    warnings: "警告",
    noWarnings: "未发现结构或 Cookie 警告。",
    empty: "输入 HTTP 字段并运行后，将在这里显示结构、Cookie 与脱敏报告。",
    notice:
      "全部分析在浏览器本地完成。Authorization、Cookie 和 Set-Cookie 在报告中始终脱敏；临时揭示只影响当前界面。",
    hidden: "已隐藏",
    reveal: "揭示敏感值",
    hide: "隐藏敏感值",
    copyReport: "复制脱敏报告",
    downloadReport: "下载脱敏报告",
    downloaded: "已开始下载",
    invalid: "HTTP 输入无效。",
    tooLarge: "输入最多 {maximumKiB} KiB。",
  },
  errors: {
    emptyInput: "请输入至少一个 HTTP 字段。",
    invalidRequestUrl: "请求 URL 必须是绝对 HTTP 或 HTTPS URL。",
    foldedHeader: "不接受已废弃的 HTTP 折行字段。",
    fallback: "HTTP 字段格式无效；请检查字段名、冒号和控制字符。",
  },
};

const en: HttpHeaderAnalyzerCopyBundle = {
  ui: {
    headers: "HTTP field section",
    requestUrl: "Request URL (optional)",
    requestUrlPlaceholder: "https://api.example.com/path",
    placeholder:
      "Paste a request or response start line and fields; omit the body",
    analyze: "Analyze",
    clear: "Clear",
    sample: "Load sample",
    input: "Input",
    result: "Analysis result",
    fields: "Fields",
    cookies: "Cookies",
    warnings: "Warnings",
    noWarnings: "No structural or cookie warnings found.",
    empty:
      "Enter HTTP fields and run the analyzer to see structure, cookies, and a redacted report.",
    notice:
      "All analysis stays in this browser. Authorization, Cookie, and Set-Cookie are always redacted in reports; temporary reveal only affects this view.",
    hidden: "hidden",
    reveal: "Reveal sensitive value",
    hide: "Hide sensitive value",
    copyReport: "Copy redacted report",
    downloadReport: "Download redacted report",
    downloaded: "Download started",
    invalid: "Invalid HTTP input.",
    tooLarge: "Input is limited to {maximumKiB} KiB.",
  },
  errors: {
    emptyInput: "Enter at least one HTTP field.",
    invalidRequestUrl: "The request URL must be an absolute HTTP or HTTPS URL.",
    foldedHeader: "Deprecated HTTP folded header lines are not accepted.",
    fallback:
      "Invalid HTTP field syntax; check field names, colons, and control characters.",
  },
};

export const httpHeaderAnalyzerCopyBundle: LocalizedCopy<HttpHeaderAnalyzerCopyBundle> =
  {
    zh,
    en,
  };

export function httpHeaderAnalyzerCopyFor(
  locale: Locale,
): HttpHeaderAnalyzerCopy {
  return localizedCopy(locale, httpHeaderAnalyzerCopyBundle).ui;
}

export function httpHeaderAnalyzerErrorCopyFor(
  locale: Locale,
): HttpHeaderAnalyzerErrorCopy {
  return localizedCopy(locale, httpHeaderAnalyzerCopyBundle).errors;
}
