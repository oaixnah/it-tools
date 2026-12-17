import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CodeFormatterCopy {
  language: string;
  indent: string;
  printWidth: string;
  singleQuotes: string;
  semicolons: string;
  dialect: string;
  keywords: string;
  preserve: string;
  upload: string;
  uploadCodeFile: string;
  format: string;
  minify: string;
  cancel: string;
  noSafeReduction: string;
  input: string;
  editHistory: string;
  undo: string;
  redo: string;
  minifyOutput: string;
  formatOutput: string;
  copy: string;
  download: string;
  outputPlaceholder: string;
  codeInput: string;
}

type CodeFormatterCopyBundle = {
  ui: CodeFormatterCopy;
};

const zh: CodeFormatterCopyBundle = {
  ui: {
    language: "语言",
    indent: "缩进",
    printWidth: "行宽",
    singleQuotes: "单引号",
    semicolons: "分号",
    dialect: "方言",
    keywords: "关键字",
    preserve: "保留",
    upload: "上传",
    uploadCodeFile: "上传代码文件",
    format: "格式化",
    minify: "压缩",
    cancel: "取消",
    noSafeReduction: "没有可安全缩小的空间，已保留原始内容。",
    input: "输入",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
    minifyOutput: "压缩结果",
    formatOutput: "格式化结果",
    copy: "复制",
    download: "下载",
    outputPlaceholder: "处理结果将在这里显示",
    codeInput: "代码输入",
  },
};

const en: CodeFormatterCopyBundle = {
  ui: {
    language: "Language",
    indent: "Indent",
    printWidth: "Print width",
    singleQuotes: "Single quotes",
    semicolons: "Semicolons",
    dialect: "Dialect",
    keywords: "Keywords",
    preserve: "Preserve",
    upload: "Upload",
    uploadCodeFile: "Upload code file",
    format: "Format",
    minify: "Minify",
    cancel: "Cancel",
    noSafeReduction:
      "No safe reduction was possible; the original content was preserved.",
    input: "Input",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
    minifyOutput: "Minified output",
    formatOutput: "Formatted output",
    copy: "Copy",
    download: "Download",
    outputPlaceholder: "Processed output appears here",
    codeInput: "Code input",
  },
};

export const codeFormatterCopyBundle: LocalizedCopy<CodeFormatterCopyBundle> = {
  zh,
  en,
};

export function codeFormatterCopyFor(locale: Locale): CodeFormatterCopy {
  return localizedCopy(locale, codeFormatterCopyBundle).ui;
}
