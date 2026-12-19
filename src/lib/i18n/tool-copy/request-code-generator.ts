import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface RequestCodeGeneratorCopy {
  generate: string;
  sample: string;
  clear: string;
  target: string;
  method: string;
  customMethod: string;
  custom: string;
  url: string;
  query: string;
  headers: string;
  name: string;
  value: string;
  addQuery: string;
  addHeader: string;
  removeQuery: string;
  removeHeader: string;
  includeBody: string;
  body: string;
  privacy: string;
  results: string;
  empty: string;
  finalUrl: string;
  code: string;
  copyCode: string;
  downloadCode: string;
  downloaded: string;
}

export interface RequestCodeGeneratorErrorCopy {
  emptyMethod: string;
  invalidMethod: string;
  invalidUrl: string;
  invalidHeaderName: string;
  invalidHeaderValue: string;
  tooLargeUrl: string;
  tooLargeRequest: string;
  duplicateHeader: string;
  fetchBody: string;
  unsupportedMethod: string;
  restrictedHeader: string;
  invalidTarget: string;
}

type RequestCodeGeneratorCopyBundle = {
  ui: RequestCodeGeneratorCopy;
  errors: RequestCodeGeneratorErrorCopy;
};

const zh: RequestCodeGeneratorCopyBundle = {
  ui: {
    generate: "生成代码",
    sample: "载入示例",
    clear: "清空",
    target: "目标语言",
    method: "HTTP 方法",
    customMethod: "自定义方法",
    custom: "自定义…",
    url: "绝对 HTTP(S) URL",
    query: "结构化查询参数",
    headers: "有序 Header",
    name: "名称",
    value: "值",
    addQuery: "添加查询参数",
    addHeader: "添加 Header",
    removeQuery: "删除查询参数",
    removeHeader: "删除 Header",
    includeBody: "包含请求正文",
    body: "原始正文",
    privacy:
      "代码只在当前浏览器中生成，不会执行、发送请求或访问目标地址。输入和生成代码按机密数据处理，仅可在当前会话恢复。",
    results: "生成结果",
    empty: "填写结构化请求并选择目标语言，以生成确定性的请求代码。",
    finalUrl: "最终 URL",
    code: "请求代码",
    copyCode: "复制代码",
    downloadCode: "下载代码文件",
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
    duplicateHeader: "所选目标无法无损保留重复 Header 名称。",
    fetchBody: "Fetch 不允许 GET 或 HEAD 请求包含正文。",
    unsupportedMethod: "所选目标不支持该 HTTP 方法。",
    restrictedHeader: "所选目标的运行时无法由应用无损控制该 Header。",
    invalidTarget: "请选择受支持的目标语言。",
  },
};

const en: RequestCodeGeneratorCopyBundle = {
  ui: {
    generate: "Generate code",
    sample: "Load sample",
    clear: "Clear",
    target: "Target language",
    method: "HTTP method",
    customMethod: "Custom method",
    custom: "Custom…",
    url: "Absolute HTTP(S) URL",
    query: "Structured query parameters",
    headers: "Ordered headers",
    name: "Name",
    value: "Value",
    addQuery: "Add query parameter",
    addHeader: "Add header",
    removeQuery: "Remove query parameter",
    removeHeader: "Remove header",
    includeBody: "Include request body",
    body: "Raw body",
    privacy:
      "Code is generated only in this browser. It is never executed, no request is sent, and the target URL is never visited. Input and generated code are secret and can be restored only in this session.",
    results: "Generated result",
    empty:
      "Fill in a structured request and choose a target to generate deterministic request code.",
    finalUrl: "Final URL",
    code: "Request code",
    copyCode: "Copy code",
    downloadCode: "Download code file",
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
    duplicateHeader:
      "The selected target cannot preserve repeated header names without normalization.",
    fetchBody: "Fetch does not allow a body with GET or HEAD.",
    unsupportedMethod: "The selected target does not support this HTTP method.",
    restrictedHeader:
      "The selected target runtime cannot preserve application control of this header.",
    invalidTarget: "Choose a supported target language.",
  },
};

export const requestCodeGeneratorCopyBundle: LocalizedCopy<RequestCodeGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function requestCodeGeneratorCopyFor(
  locale: Locale,
): RequestCodeGeneratorCopy {
  return localizedCopy(locale, requestCodeGeneratorCopyBundle).ui;
}

export function requestCodeGeneratorErrorCopyFor(
  locale: Locale,
): RequestCodeGeneratorErrorCopy {
  return localizedCopy(locale, requestCodeGeneratorCopyBundle).errors;
}
