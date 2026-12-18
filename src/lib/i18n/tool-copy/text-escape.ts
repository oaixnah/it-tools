import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface TextEscapeCopy {
  operation: string;
  escape: string;
  unescape: string;
  htmlAllNonAscii: string;
  unicodeAll: string;
  unicodeSurrogatePairs: string;
  quote: string;
  includeWrapperQuotes: string;
  escapeNonAscii: string;
  upload: string;
  uploadTextFile: string;
  cancel: string;
  clear: string;
  input: string;
  output: string;
  copy: string;
  download: string;
}

type TextEscapeCopyBundle = {
  ui: TextEscapeCopy;
};

const zh: TextEscapeCopyBundle = {
  ui: {
    operation: "操作",
    escape: "转义",
    unescape: "反转义",
    htmlAllNonAscii: "转义全部非 ASCII",
    unicodeAll: "转义全部字符",
    unicodeSurrogatePairs: "使用代理对",
    quote: "引号",
    includeWrapperQuotes: "包含外层引号",
    escapeNonAscii: "转义非 ASCII",
    upload: "上传",
    uploadTextFile: "上传文本文件",
    cancel: "取消",
    clear: "清空",
    input: "输入",
    output: "输出",
    copy: "复制",
    download: "下载",
  },
};

const en: TextEscapeCopyBundle = {
  ui: {
    operation: "Operation",
    escape: "Escape",
    unescape: "Unescape",
    htmlAllNonAscii: "Escape all non-ASCII",
    unicodeAll: "Escape every character",
    unicodeSurrogatePairs: "Use surrogate pairs",
    quote: "Quote",
    includeWrapperQuotes: "Include wrapper quotes",
    escapeNonAscii: "Escape non-ASCII",
    upload: "Upload",
    uploadTextFile: "Upload text file",
    cancel: "Cancel",
    clear: "Clear",
    input: "Input",
    output: "Output",
    copy: "Copy",
    download: "Download",
  },
};

export const textEscapeCopyBundle: LocalizedCopy<TextEscapeCopyBundle> = {
  zh,
  en,
};

export function textEscapeCopyFor(locale: Locale): TextEscapeCopy {
  return localizedCopy(locale, textEscapeCopyBundle).ui;
}
