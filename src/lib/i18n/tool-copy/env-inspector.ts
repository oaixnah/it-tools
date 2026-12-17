import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface EnvInspectorCopy {
  analyze: string;
  sample: string;
  upload: string;
  clear: string;
  source: string;
  sourcePlaceholder: string;
  notice: string;
  results: string;
  entries: string;
  errors: string;
  warnings: string;
  info: string;
  diagnostics: string;
  noDiagnostics: string;
  empty: string;
  hidden: string;
  notRetained: string;
  reveal: string;
  hide: string;
  exported: string;
  sensitive: string;
  line: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  emptyInput: string;
  tooLarge: string;
  invalidText: string;
  invalidInput: string;
}

export type EnvInspectorDiagnosticCopy = Record<string, string>;

type EnvInspectorCopyBundle = {
  ui: EnvInspectorCopy;
  diagnostics: EnvInspectorDiagnosticCopy;
};

const zh: EnvInspectorCopyBundle = {
  ui: {
    analyze: "检查",
    sample: "载入示例",
    upload: "导入 .env 文件",
    clear: "清空",
    source: "dotenv 输入",
    sourcePlaceholder: "粘贴 .env 内容；值不会上传",
    notice:
      "所有检查均在当前浏览器完成。所有值默认隐藏，复制、下载、历史和工作区输出不包含任何原始值。",
    results: "检查结果",
    entries: "变量",
    errors: "错误",
    warnings: "警告",
    info: "提示",
    diagnostics: "诊断",
    noDiagnostics: "未发现问题。",
    empty: "输入或导入 dotenv 内容后运行检查。",
    hidden: "已隐藏",
    notRetained: "历史未保留原值",
    reveal: "揭示变量值",
    hide: "隐藏变量值",
    exported: "export 前缀",
    sensitive: "疑似敏感",
    line: "行",
    copyReport: "复制脱敏报告",
    downloadReport: "下载脱敏报告",
    downloaded: "已开始下载",
    emptyInput: "请输入 dotenv 内容。",
    tooLarge: "输入不能超过 512 KiB。",
    invalidText: "文件必须是有效的 UTF-8 文本。",
    invalidInput: "dotenv 输入无效。",
  },
  diagnostics: {
    DOTENV_INVALID_LINE: "赋值行必须包含等号。",
    DOTENV_INVALID_KEY: "环境变量名无效。",
    DOTENV_DUPLICATE_KEY: "变量重复赋值；常见 dotenv 加载器会采用最后一个值。",
    DOTENV_EMPTY_VALUE: "变量值为空。",
    DOTENV_UNCLOSED_QUOTE: "引号值必须在同一行闭合。",
    DOTENV_TRAILING_CONTENT: "引号值后只能出现空白或注释。",
    DOTENV_SENSITIVE_VALUE: "该变量可能包含敏感配置，报告中始终脱敏。",
    DOTENV_NO_ENTRIES: "没有找到环境变量赋值。",
  },
};

const en: EnvInspectorCopyBundle = {
  ui: {
    analyze: "Inspect",
    sample: "Load sample",
    upload: "Upload .env file",
    clear: "Clear",
    source: "dotenv input",
    sourcePlaceholder: "Paste .env content; values are never uploaded",
    notice:
      "Inspection stays in this browser. All values are hidden by default, and copy, download, history, and workspace output contain no original values.",
    results: "Inspection results",
    entries: "Entries",
    errors: "Errors",
    warnings: "Warnings",
    info: "Info",
    diagnostics: "Diagnostics",
    noDiagnostics: "No diagnostics found.",
    empty: "Enter or upload dotenv content, then run the inspection.",
    hidden: "hidden",
    notRetained: "original value not retained",
    reveal: "Reveal variable value",
    hide: "Hide variable value",
    exported: "export prefix",
    sensitive: "possibly sensitive",
    line: "line",
    copyReport: "Copy redacted report",
    downloadReport: "Download redacted report",
    downloaded: "Download started",
    emptyInput: "Enter dotenv content.",
    tooLarge: "Input is limited to 512 KiB.",
    invalidText: "The file must contain valid UTF-8 text.",
    invalidInput: "Invalid dotenv input.",
  },
  diagnostics: {
    DOTENV_INVALID_LINE: "Assignments require an equals sign.",
    DOTENV_INVALID_KEY: "The environment variable name is invalid.",
    DOTENV_DUPLICATE_KEY:
      "The variable is assigned more than once; common dotenv loaders use the last value.",
    DOTENV_EMPTY_VALUE: "The variable has an empty value.",
    DOTENV_UNCLOSED_QUOTE: "Quoted values must close on the same line.",
    DOTENV_TRAILING_CONTENT:
      "Only whitespace or a comment may follow a quoted value.",
    DOTENV_SENSITIVE_VALUE:
      "This variable may contain sensitive configuration and is always redacted from reports.",
    DOTENV_NO_ENTRIES: "No environment variable assignments were found.",
  },
};

export const envInspectorCopyBundle: LocalizedCopy<EnvInspectorCopyBundle> = {
  zh,
  en,
};

export function envInspectorCopyFor(locale: Locale): EnvInspectorCopy {
  return localizedCopy(locale, envInspectorCopyBundle).ui;
}

export function envInspectorDiagnosticCopyFor(
  locale: Locale,
): EnvInspectorDiagnosticCopy {
  return localizedCopy(locale, envInspectorCopyBundle).diagnostics;
}
