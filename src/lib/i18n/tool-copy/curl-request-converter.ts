import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CurlRequestConverterCopy {
  convert: string;
  sample: string;
  clear: string;
  source: string;
  sourcePlaceholder: string;
  privacy: string;
  results: string;
  empty: string;
  method: string;
  finalUrl: string;
  headers: string;
  noHeaders: string;
  body: string;
  emptyBody: string;
  noBody: string;
  normalized: string;
  copyCurl: string;
  downloadCurl: string;
  downloaded: string;
}

export interface CurlRequestConverterErrorCopy {
  emptyInput: string;
  tooLarge: string;
  unsafe: string;
  invalidHeader: string;
  invalidMethod: string;
  invalidUrl: string;
  invalidSource: string;
}

type CurlRequestConverterCopyBundle = {
  ui: CurlRequestConverterCopy;
  errors: CurlRequestConverterErrorCopy;
};

const zh: CurlRequestConverterCopyBundle = {
  ui: {
    convert: "转换 cURL",
    sample: "载入示例",
    clear: "清空",
    source: "cURL 命令",
    sourcePlaceholder: "粘贴以 curl 开头的受限命令",
    privacy:
      "命令只在当前浏览器中解析，不会执行、读取文件、发送请求或访问目标地址。输入按机密数据处理，仅可在当前会话恢复。",
    results: "转换结果",
    empty: "粘贴受支持的 cURL 命令，以查看共享请求模型和规范化输出。",
    method: "HTTP 方法",
    finalUrl: "最终 URL",
    headers: "有序 Header",
    noHeaders: "无",
    body: "原始正文",
    emptyBody: "（空正文）",
    noBody: "未提供",
    normalized: "规范化 cURL",
    copyCurl: "复制规范化 cURL",
    downloadCurl: "下载 .sh 文件",
    downloaded: "已开始下载",
  },
  errors: {
    emptyInput: "请输入 cURL 命令。",
    tooLarge: "cURL 输入不得超过 {maximumKiB} KiB。",
    unsafe: "命令包含不受支持的选项、文件引用或 shell 语义。",
    invalidHeader:
      "Header 必须包含冒号，名称必须是 HTTP token，值不能包含控制字符。",
    invalidMethod: "HTTP 方法必须是非空 token，且只能指定一次。",
    invalidUrl: "请输入一个有效且不含嵌入凭据的绝对 HTTP(S) URL。",
    invalidSource: "cURL 命令无效；请检查引号、转义和参数值。",
  },
};

const en: CurlRequestConverterCopyBundle = {
  ui: {
    convert: "Convert cURL",
    sample: "Load sample",
    clear: "Clear",
    source: "cURL command",
    sourcePlaceholder: "Paste a restricted command beginning with curl",
    privacy:
      "The command is parsed only in this browser. It is never executed, no files are read, no request is sent, and the target URL is never visited. Input is secret and can be restored only in this session.",
    results: "Conversion result",
    empty:
      "Paste a supported cURL command to inspect the shared request model and normalized output.",
    method: "HTTP method",
    finalUrl: "Final URL",
    headers: "Ordered headers",
    noHeaders: "None",
    body: "Raw body",
    emptyBody: "(empty body)",
    noBody: "Not provided",
    normalized: "Normalized cURL",
    copyCurl: "Copy normalized cURL",
    downloadCurl: "Download .sh file",
    downloaded: "Download started",
  },
  errors: {
    emptyInput: "Enter a cURL command.",
    tooLarge: "cURL input is limited to {maximumKiB} KiB.",
    unsafe:
      "The command contains an unsupported option, file reference, or shell construct.",
    invalidHeader:
      "Headers require a colon, an HTTP token name, and a value without control characters.",
    invalidMethod:
      "The HTTP method must be a non-empty token and can be specified only once.",
    invalidUrl:
      "Enter one valid absolute HTTP(S) URL without embedded credentials.",
    invalidSource:
      "The cURL command is invalid. Check quotes, escapes, and option values.",
  },
};

export const curlRequestConverterCopyBundle: LocalizedCopy<CurlRequestConverterCopyBundle> =
  {
    zh,
    en,
  };

export function curlRequestConverterCopyFor(
  locale: Locale,
): CurlRequestConverterCopy {
  return localizedCopy(locale, curlRequestConverterCopyBundle).ui;
}

export function curlRequestConverterErrorCopyFor(
  locale: Locale,
): CurlRequestConverterErrorCopy {
  return localizedCopy(locale, curlRequestConverterCopyBundle).errors;
}
