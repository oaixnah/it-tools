import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface TextDiffCopy {
  granularity: string;
  lines: string;
  words: string;
  ignoreWhitespace: string;
  ignoreCase: string;
  swap: string;
  compare: string;
  cancel: string;
  originalLabel: string;
  changedLabel: string;
  upload: string;
  uploadSide: string;
  diffResult: string;
  copyPatch: string;
  downloadPatch: string;
  originalText: string;
  changedText: string;
}

type TextDiffCopyBundle = {
  ui: TextDiffCopy;
};

const zh: TextDiffCopyBundle = {
  ui: {
    granularity: "差异粒度",
    lines: "行级",
    words: "词级",
    ignoreWhitespace: "忽略空白",
    ignoreCase: "忽略大小写",
    swap: "交换",
    compare: "比较",
    cancel: "取消",
    originalLabel: "原始文本",
    changedLabel: "新文本",
    upload: "上传",
    uploadSide: "{side} 上传",
    diffResult: "差异结果",
    copyPatch: "复制补丁",
    downloadPatch: "下载补丁",
    originalText: "原始文本",
    changedText: "新文本",
  },
};

const en: TextDiffCopyBundle = {
  ui: {
    granularity: "Granularity",
    lines: "Lines",
    words: "Words",
    ignoreWhitespace: "Ignore whitespace",
    ignoreCase: "Ignore case",
    swap: "Swap",
    compare: "Compare",
    cancel: "Cancel",
    originalLabel: "Original",
    changedLabel: "Changed",
    upload: "Upload",
    uploadSide: "{side} upload",
    diffResult: "Diff result",
    copyPatch: "Copy patch",
    downloadPatch: "Download patch",
    originalText: "Original text",
    changedText: "Changed text",
  },
};

export const textDiffCopyBundle: LocalizedCopy<TextDiffCopyBundle> = {
  zh,
  en,
};

export function textDiffCopyFor(locale: Locale): TextDiffCopy {
  return localizedCopy(locale, textDiffCopyBundle).ui;
}
