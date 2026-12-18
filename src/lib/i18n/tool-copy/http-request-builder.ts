import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface HttpRequestBuilderCopy {
  build: string;
  sample: string;
  clear: string;
  method: string;
  customMethod: string;
  custom: string;
  url: string;
  urlPlaceholder: string;
  query: string;
  headers: string;
  name: string;
  value: string;
  addQuery: string;
  addHeader: string;
  removeQuery: string;
  removeHeader: string;
  body: string;
  bodyPlaceholder: string;
  privacy: string;
  results: string;
  empty: string;
  finalUrl: string;
  requestTarget: string;
  requestLine: string;
  headerSection: string;
  requestText: string;
  copyRequest: string;
  downloadRequest: string;
  downloaded: string;
}

export interface HttpRequestBuilderErrorCopy {
  emptyMethod: string;
  invalidMethod: string;
  invalidUrl: string;
  invalidHeaderName: string;
  invalidHeaderValue: string;
  tooLargeUrl: string;
  tooLargeRequest: string;
}

type HttpRequestBuilderCopyBundle = {
  ui: HttpRequestBuilderCopy;
  errors: HttpRequestBuilderErrorCopy;
};

const zh: HttpRequestBuilderCopyBundle = {
  ui: {
    build: "构建请求",
    sample: "载入示例",
    clear: "清空",
    method: "HTTP 方法",
    customMethod: "自定义方法",
    custom: "自定义…",
    url: "绝对 HTTP(S) URL",
    urlPlaceholder: "https://api.example.com/v1/items?source=url",
    query: "结构化查询参数",
    headers: "有序 Header",
    name: "名称",
    value: "值",
    addQuery: "添加查询参数",
    addHeader: "添加 Header",
    removeQuery: "删除查询参数",
    removeHeader: "删除 Header",
    body: "原始正文（可选）",
    bodyPlaceholder: "原样附加到请求文本",
    privacy:
      "请求只在当前浏览器中构建，不会发送或访问目标地址。输入按机密数据处理，仅可在当前会话恢复。",
    results: "生成结果",
    empty: "填写结构化请求，然后构建确定性的 HTTP/1.1 文本。",
    finalUrl: "最终 URL",
    requestTarget: "Request target",
    requestLine: "请求行",
    headerSection: "有效 Header 段",
    requestText: "完整请求文本",
    copyRequest: "复制完整请求",
    downloadRequest: "下载 .http 文件",
    downloaded: "已开始下载",
  },
  errors: {
    emptyMethod: "请输入 HTTP 方法。",
    invalidMethod: "HTTP 方法只能包含 token 字符。",
    invalidUrl: "请输入有效且不含嵌入凭据的绝对 HTTP(S) URL。",
    invalidHeaderName: "Header 名称必须是非空 HTTP token。",
    invalidHeaderValue: "Header 值不能包含换行或控制字符（制表符除外）。",
    tooLargeUrl: "URL 不得超过 {maximum} 字节。",
    tooLargeRequest: "完整请求不得超过 {maximumKiB} KiB。",
  },
};

const en: HttpRequestBuilderCopyBundle = {
  ui: {
    build: "Build request",
    sample: "Load sample",
    clear: "Clear",
    method: "HTTP method",
    customMethod: "Custom method",
    custom: "Custom…",
    url: "Absolute HTTP(S) URL",
    urlPlaceholder: "https://api.example.com/v1/items?source=url",
    query: "Structured query parameters",
    headers: "Ordered headers",
    name: "Name",
    value: "Value",
    addQuery: "Add query parameter",
    addHeader: "Add header",
    removeQuery: "Remove query parameter",
    removeHeader: "Remove header",
    body: "Raw body (optional)",
    bodyPlaceholder: "Appended to request text as entered",
    privacy:
      "The request is built only in this browser. It is never sent and the target URL is never visited. Input is secret and can be restored only in this session.",
    results: "Generated request",
    empty:
      "Fill in the structured request, then build deterministic HTTP/1.1 text.",
    finalUrl: "Final URL",
    requestTarget: "Request target",
    requestLine: "Request line",
    headerSection: "Effective header section",
    requestText: "Complete request text",
    copyRequest: "Copy complete request",
    downloadRequest: "Download .http file",
    downloaded: "Download started",
  },
  errors: {
    emptyMethod: "Enter an HTTP method.",
    invalidMethod: "HTTP method must contain token characters only.",
    invalidUrl:
      "Enter a valid absolute HTTP(S) URL without embedded credentials.",
    invalidHeaderName: "Header name must be a non-empty HTTP token.",
    invalidHeaderValue:
      "Header value cannot contain line breaks or control characters other than tab.",
    tooLargeUrl: "URL is limited to {maximum} bytes.",
    tooLargeRequest: "The complete request is limited to {maximumKiB} KiB.",
  },
};

export const httpRequestBuilderCopyBundle: LocalizedCopy<HttpRequestBuilderCopyBundle> =
  {
    zh,
    en,
  };

export function httpRequestBuilderCopyFor(
  locale: Locale,
): HttpRequestBuilderCopy {
  return localizedCopy(locale, httpRequestBuilderCopyBundle).ui;
}

export function httpRequestBuilderErrorCopyFor(
  locale: Locale,
): HttpRequestBuilderErrorCopy {
  return localizedCopy(locale, httpRequestBuilderCopyBundle).errors;
}
