import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { SensitiveDataKind } from "@/lib/tools/sensitive-data/types";

export interface TextRedactorCopy {
  redact: string;
  loadSample: string;
  upload: string;
  reset: string;
  source: string;
  output: string;
  placeholder: string;
  privacy: string;
  boundary: string;
  replacements: string;
  inputBytes: string;
  outputBytes: string;
  noReplacements: string;
  summary: string;
  copy: string;
  download: string;
  downloaded: string;
  empty: string;
  emptyError: string;
  inputError: string;
  limitError: string;
  invalidFile: string;
}

export type TextRedactorKindLabels = Record<SensitiveDataKind, string>;

type TextRedactorCopyBundle = {
  ui: TextRedactorCopy;
  labels: TextRedactorKindLabels;
};

const zh: TextRedactorCopyBundle = {
  ui: {
    redact: "脱敏文本",
    loadSample: "载入示例",
    upload: "导入文本文件",
    reset: "重置",
    source: "源文本",
    output: "脱敏文本",
    placeholder: "粘贴需要脱敏的配置、日志、文档或代码；内容不会上传",
    privacy:
      "处理完全在当前浏览器进行。只生成不可逆类型占位符，不生成映射；源文、命中值和脱敏结果不进入历史、预设或工作区。",
    boundary:
      "自动模式可能误报或漏报，脱敏结果仍可能包含未支持的敏感内容；分享或发布前必须人工复核。",
    replacements: "替换数",
    inputBytes: "输入字节",
    outputBytes: "输出字节",
    noReplacements: "未发现受支持的模式；输出与输入相同。",
    summary: "替换类型",
    copy: "复制脱敏文本",
    download: "下载脱敏文本",
    downloaded: "已开始下载",
    empty: "输入文本后运行脱敏。",
    emptyError: "请输入待脱敏文本。",
    inputError: "输入无效或包含 NUL 字节。",
    limitError:
      "输入不能超过 1 MiB、100,000 行或 10,000 个命中；输出不能超过 2 MiB。",
    invalidFile: "文件必须是 1 MiB 内的有效 UTF-8 文本。",
  },
  labels: {
    "private-key": "私钥",
    "bearer-token": "Bearer Token",
    "sensitive-assignment": "敏感赋值",
    "credential-uri": "URI 密码",
    jwt: "JWT",
    email: "电子邮箱候选",
    "payment-card": "支付卡候选",
    "international-phone": "国际电话号码候选",
    ipv4: "IPv4 候选",
  },
};

const en: TextRedactorCopyBundle = {
  ui: {
    redact: "Redact text",
    loadSample: "Load sample",
    upload: "Upload text file",
    reset: "Reset",
    source: "Source text",
    output: "Redacted text",
    placeholder:
      "Paste config, logs, documents, or code to redact; content is never uploaded",
    privacy:
      "Processing stays in this browser. It creates irreversible type placeholders without a mapping; source, matched values, and redacted output are excluded from history, presets, and the workspace.",
    boundary:
      "Automated patterns can miss or misclassify data, so redacted output may still contain unsupported sensitive content. Review it before sharing or release.",
    replacements: "replacements",
    inputBytes: "input bytes",
    outputBytes: "output bytes",
    noReplacements:
      "No supported patterns were found; output matches the input.",
    summary: "Replacement types",
    copy: "Copy redacted text",
    download: "Download redacted text",
    downloaded: "Download started",
    empty: "Enter text, then run redaction.",
    emptyError: "Enter text to redact.",
    inputError: "Input is invalid or contains a NUL byte.",
    limitError:
      "Input cannot exceed 1 MiB, 100,000 lines, or 10,000 findings; output cannot exceed 2 MiB.",
    invalidFile: "The file must be valid UTF-8 text within 1 MiB.",
  },
  labels: {
    "private-key": "Private key",
    "bearer-token": "Bearer token",
    "sensitive-assignment": "Sensitive assignment",
    "credential-uri": "URI password",
    jwt: "JWT",
    email: "Email candidate",
    "payment-card": "Payment card candidate",
    "international-phone": "International phone candidate",
    ipv4: "IPv4 candidate",
  },
};

export const textRedactorCopyBundle: LocalizedCopy<TextRedactorCopyBundle> = {
  zh,
  en,
};

export function textRedactorCopyFor(locale: Locale): TextRedactorCopy {
  return localizedCopy(locale, textRedactorCopyBundle).ui;
}

export function textRedactorLabelsFor(locale: Locale): TextRedactorKindLabels {
  return localizedCopy(locale, textRedactorCopyBundle).labels;
}
