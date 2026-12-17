import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PromptDiffCopy {
  granularity: string;
  lines: string;
  words: string;
  ignoreWhitespace: string;
  normalizeLineEndings: string;
  swap: string;
  compare: string;
  cancel: string;
  clear: string;
  comparing: string;
  original: string;
  revised: string;
  placeholder: string;
  privacy: string;
  limit: string;
  result: string;
  empty: string;
  added: string;
  removed: string;
  changed: string;
  unchanged: string;
  diffRegion: string;
  reportNotice: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface PromptDiffErrorCopy {
  emptyInput: string;
  cancelled: string;
  leftLimit: string;
  rightLimit: string;
  limitExceeded: string;
  invalidInput: string;
  fallback: string;
}

type PromptDiffCopyBundle = {
  ui: PromptDiffCopy;
  errors: PromptDiffErrorCopy;
};

const zh: PromptDiffCopyBundle = {
  ui: {
    granularity: "差异粒度",
    lines: "行级",
    words: "词级",
    ignoreWhitespace: "忽略空白",
    normalizeLineEndings: "统一换行符",
    swap: "交换",
    compare: "比较 Prompt",
    cancel: "取消",
    clear: "清空",
    comparing: "本地比较中…",
    original: "原始 Prompt",
    revised: "修订 Prompt",
    placeholder: "粘贴 Prompt…",
    privacy:
      "两个 Prompt 与可视差异仅保留在当前页面内存中，不上传、不进入历史或工作区。",
    limit: "每侧最多 1 MiB UTF-8；大小写始终敏感，复杂度超限时安全停止。",
    result: "Prompt 差异",
    empty: "比较后在此显示差异。",
    added: "新增",
    removed: "删除",
    changed: "修改",
    unchanged: "未变",
    diffRegion: "可聚焦 Prompt 差异",
    reportNotice: "JSON 报告只含计数、选项和统计，不含 Prompt 或差异文本。",
    copyReport: "复制脱敏报告",
    downloadReport: "下载脱敏报告",
    downloaded: "已开始下载",
  },
  errors: {
    emptyInput: "请至少输入一个 Prompt 版本。",
    cancelled: "Prompt 比较已取消。",
    leftLimit: "原始 Prompt 不能超过 1 MiB UTF-8。",
    rightLimit: "修订 Prompt 不能超过 1 MiB UTF-8。",
    limitExceeded: "Prompt 差异过于复杂，已安全停止。",
    invalidInput: "Prompt 不能包含空字节等二进制内容。",
    fallback: "无法完成 Prompt 比较。",
  },
};

const en: PromptDiffCopyBundle = {
  ui: {
    granularity: "Granularity",
    lines: "Lines",
    words: "Words",
    ignoreWhitespace: "Ignore whitespace",
    normalizeLineEndings: "Normalize line endings",
    swap: "Swap",
    compare: "Compare prompts",
    cancel: "Cancel",
    clear: "Clear",
    comparing: "Comparing locally…",
    original: "Original prompt",
    revised: "Revised prompt",
    placeholder: "Paste a prompt…",
    privacy:
      "Both prompts and the visual diff stay only in this page's memory: no upload, history, or workspace persistence.",
    limit:
      "Each side is limited to 1 MiB of UTF-8; comparison is always case-sensitive and stops safely at the complexity limit.",
    result: "Prompt difference",
    empty: "Compare the prompts to see their difference.",
    added: "Added",
    removed: "Removed",
    changed: "Changed",
    unchanged: "Unchanged",
    diffRegion: "Focusable prompt difference",
    reportNotice:
      "The JSON report contains only counts, options, and statistics—never prompt or diff text.",
    copyReport: "Copy redacted report",
    downloadReport: "Download redacted report",
    downloaded: "Download started",
  },
  errors: {
    emptyInput: "Enter at least one prompt version.",
    cancelled: "Prompt comparison was cancelled.",
    leftLimit: "The original prompt cannot exceed 1 MiB of UTF-8.",
    rightLimit: "The revised prompt cannot exceed 1 MiB of UTF-8.",
    limitExceeded: "The prompt difference is too complex and stopped safely.",
    invalidInput: "Prompts cannot contain null bytes or other binary content.",
    fallback: "Could not compare the prompts.",
  },
};

export const promptDiffCopyBundle: LocalizedCopy<PromptDiffCopyBundle> = {
  zh,
  en,
};

export function promptDiffCopyFor(locale: Locale): PromptDiffCopy {
  return localizedCopy(locale, promptDiffCopyBundle).ui;
}

export function promptDiffErrorCopyFor(locale: Locale): PromptDiffErrorCopy {
  return localizedCopy(locale, promptDiffCopyBundle).errors;
}
