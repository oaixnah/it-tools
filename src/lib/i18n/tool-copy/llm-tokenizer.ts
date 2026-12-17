import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface LlmTokenizerCopy {
  inputTitle: string;
  inputDescription: string;
  model: string;
  text: string;
  placeholder: string;
  count: string;
  cancel: string;
  clear: string;
  counting: string;
  privacy: string;
  limit: string;
  boundaryTitle: string;
  boundary: string;
  resultTitle: string;
  resultDescription: string;
  empty: string;
  tokens: string;
  characters: string;
  bytes: string;
  contextWindow: string;
  remaining: string;
  maxOutput: string;
  contextUsage: string;
  catalogAsOf: string;
  encoding: string;
  scope: string;
  plainTextOnly: string;
  copy: string;
  download: string;
  downloaded: string;
}

export interface LlmTokenizerErrorCopy {
  emptyInput: string;
  modelId: string;
  text: string;
  cancelled: string;
  worker: string;
  limitExceeded: string;
  fallback: string;
}

type LlmTokenizerCopyBundle = {
  ui: LlmTokenizerCopy;
  errors: LlmTokenizerErrorCopy;
};

const zh: LlmTokenizerCopyBundle = {
  ui: {
    inputTitle: "纯文本输入",
    inputDescription: "选择版本化模型并在本地计算 o200k_base Token。",
    model: "OpenAI 模型",
    text: "待计数文本",
    placeholder: "粘贴 Prompt 或其他纯文本…",
    count: "计算 Token",
    cancel: "取消",
    clear: "清空",
    counting: "本地计算中…",
    privacy: "文本与报告仅保留在当前页面内存中，不上传、不进入历史或工作区。",
    limit: "输入上限为 1 MiB UTF-8；Worker 最长运行 30 秒。",
    boundaryTitle: "计数边界",
    boundary:
      "这是纯文本本地计数，不包含图片、文件、消息边界、工具 Schema 或完整 API 请求开销。",
    resultTitle: "Token 与上下文报告",
    resultDescription: "目录日期、模型上限与编码器均来自版本化离线契约。",
    empty: "输入文本并开始计算。",
    tokens: "Token 数",
    characters: "Unicode 字符",
    bytes: "UTF-8 字节",
    contextWindow: "上下文窗口",
    remaining: "剩余上下文",
    maxOutput: "最大输出",
    contextUsage: "上下文占比",
    catalogAsOf: "目录日期",
    encoding: "编码器",
    scope: "范围",
    plainTextOnly: "仅纯文本",
    copy: "复制 JSON 报告",
    download: "下载 JSON",
    downloaded: "已开始下载",
  },
  errors: {
    emptyInput: "请输入需要计数的纯文本。",
    modelId: "请选择版本化目录中的模型。",
    text: "纯文本不能超过 1 MiB UTF-8 数据。",
    cancelled: "Token 计算已取消。",
    worker: "Tokenizer 运行时不可用；请先联网打开并使用一次此工具。",
    limitExceeded: "Token 计算超过 30 秒安全时限。",
    fallback: "本地 Tokenizer 无法完成计数。",
  },
};

const en: LlmTokenizerCopyBundle = {
  ui: {
    inputTitle: "Plain-text input",
    inputDescription:
      "Choose a versioned model and count o200k_base tokens locally.",
    model: "OpenAI model",
    text: "Text to count",
    placeholder: "Paste a prompt or other plain text…",
    count: "Count tokens",
    cancel: "Cancel",
    clear: "Clear",
    counting: "Counting locally…",
    privacy:
      "Text and reports stay only in this page's memory: no upload, history, or workspace persistence.",
    limit:
      "Input is limited to 1 MiB of UTF-8 data; the Worker has a 30-second ceiling.",
    boundaryTitle: "Counting boundary",
    boundary:
      "This is local plain-text counting. It excludes images, files, message framing, tool schemas, and other full API request overhead.",
    resultTitle: "Token and context report",
    resultDescription:
      "Catalog date, model limits, and encoding come from the versioned offline contract.",
    empty: "Enter text and start counting.",
    tokens: "Tokens",
    characters: "Unicode characters",
    bytes: "UTF-8 bytes",
    contextWindow: "Context window",
    remaining: "Remaining context",
    maxOutput: "Maximum output",
    contextUsage: "Context usage",
    catalogAsOf: "Catalog as of",
    encoding: "Encoding",
    scope: "Scope",
    plainTextOnly: "Plain text only",
    copy: "Copy JSON report",
    download: "Download JSON",
    downloaded: "Download started",
  },
  errors: {
    emptyInput: "Enter plain text to count.",
    modelId: "Choose a model from the versioned catalog.",
    text: "Plain text cannot exceed 1 MiB of UTF-8 data.",
    cancelled: "Token counting was cancelled.",
    worker:
      "The tokenizer runtime is unavailable. Open and use this tool once while online.",
    limitExceeded: "Token counting exceeded the 30-second safety limit.",
    fallback: "The local tokenizer could not complete the count.",
  },
};

export const llmTokenizerCopyBundle: LocalizedCopy<LlmTokenizerCopyBundle> = {
  zh,
  en,
};

export function llmTokenizerCopyFor(locale: Locale): LlmTokenizerCopy {
  return localizedCopy(locale, llmTokenizerCopyBundle).ui;
}

export function llmTokenizerErrorCopyFor(
  locale: Locale,
): LlmTokenizerErrorCopy {
  return localizedCopy(locale, llmTokenizerCopyBundle).errors;
}
