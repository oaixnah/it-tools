import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface UrlInspectorCopy {
  inspect: string;
  sample: string;
  clear: string;
  primaryUrl: string;
  comparisonUrl: string;
  primaryPlaceholder: string;
  comparisonPlaceholder: string;
  privacy: string;
  results: string;
  empty: string;
  primary: string;
  comparison: string;
  comparisonResults: string;
  serialized: string;
  protocol: string;
  origin: string;
  hostname: string;
  host: string;
  port: string;
  defaultPort: string;
  pathname: string;
  search: string;
  none: string;
  query: string;
  hash: string;
  fragment: string;
  requestTarget: string;
  sameCanonical: string;
  sameResource: string;
  sameOrigin: string;
  yes: string;
  no: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  errorSeparator: string;
  emptyInput: string;
  invalid: string;
  unsupported: string;
  tooLarge: string;
}

type UrlInspectorCopyBundle = {
  ui: UrlInspectorCopy;
};

const zh: UrlInspectorCopyBundle = {
  ui: {
    inspect: "检查 URL",
    sample: "载入比较示例",
    clear: "清空",
    primaryUrl: "主 URL",
    comparisonUrl: "比较 URL（可选）",
    primaryPlaceholder: "例如 https://example.com/path?q=1#section",
    comparisonPlaceholder: "例如 https://example.com/path?q=1#other",
    privacy:
      "URL 只在当前浏览器中解析和比较，不会被访问、发送或用于 DNS 查询。输入按机密数据处理，仅可在当前会话恢复。",
    results: "检查结果",
    empty: "输入一个绝对 HTTP(S) URL，然后运行检查。",
    primary: "主 URL",
    comparison: "比较 URL",
    comparisonResults: "比较结论",
    serialized: "WHATWG 规范 URL",
    protocol: "协议",
    origin: "Origin",
    hostname: "主机名",
    host: "主机与端口",
    port: "端口",
    defaultPort: "默认",
    pathname: "路径",
    search: "查询字符串",
    none: "无",
    query: "有序查询参数",
    hash: "Hash",
    fragment: "Fragment",
    requestTarget: "HTTP request-target",
    sameCanonical: "规范 URL 相同",
    sameResource: "忽略 fragment 后资源相同",
    sameOrigin: "Origin 相同",
    yes: "是",
    no: "否",
    copyValue: "复制值",
    copyReport: "复制完整报告",
    downloadReport: "下载完整报告",
    downloaded: "已开始下载",
    errorSeparator: "：",
    emptyInput: "请输入一个绝对 HTTP 或 HTTPS URL。",
    invalid: "请输入有效的绝对 HTTP 或 HTTPS URL。",
    unsupported: "仅支持不含嵌入式用户名或密码的绝对 HTTP(S) URL。",
    tooLarge: "每个 URL 不得超过 {maximumBytes} 字节。",
  },
};

const en: UrlInspectorCopyBundle = {
  ui: {
    inspect: "Inspect URLs",
    sample: "Load comparison sample",
    clear: "Clear",
    primaryUrl: "Primary URL",
    comparisonUrl: "Comparison URL (optional)",
    primaryPlaceholder: "For example, https://example.com/path?q=1#section",
    comparisonPlaceholder: "For example, https://example.com/path?q=1#other",
    privacy:
      "URLs are parsed and compared only in this browser. They are never visited, sent, or used for DNS lookups. Input is treated as secret and can be restored only in this session.",
    results: "Inspection results",
    empty: "Enter an absolute HTTP(S) URL, then run the inspection.",
    primary: "Primary URL",
    comparison: "Comparison URL",
    comparisonResults: "Comparison results",
    serialized: "WHATWG serialized URL",
    protocol: "Protocol",
    origin: "Origin",
    hostname: "Hostname",
    host: "Host and port",
    port: "Port",
    defaultPort: "default",
    pathname: "Pathname",
    search: "Search",
    none: "none",
    query: "Ordered query parameters",
    hash: "Hash",
    fragment: "Fragment",
    requestTarget: "HTTP request-target",
    sameCanonical: "Same canonical URL",
    sameResource: "Same resource without fragment",
    sameOrigin: "Same origin",
    yes: "Yes",
    no: "No",
    copyValue: "Copy value",
    copyReport: "Copy full report",
    downloadReport: "Download full report",
    downloaded: "Download started",
    errorSeparator: ": ",
    emptyInput: "Enter an absolute HTTP or HTTPS URL.",
    invalid: "Enter a valid absolute HTTP or HTTPS URL.",
    unsupported:
      "Only absolute HTTP(S) URLs without embedded usernames or passwords are supported.",
    tooLarge: "Each URL is limited to {maximumBytes} bytes.",
  },
};

export const urlInspectorCopyBundle: LocalizedCopy<UrlInspectorCopyBundle> = {
  zh,
  en,
};

export function urlInspectorCopyFor(locale: Locale): UrlInspectorCopy {
  return localizedCopy(locale, urlInspectorCopyBundle).ui;
}
