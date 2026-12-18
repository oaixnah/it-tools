import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface MergeConflictResolverCopy {
  example: string;
  upload: string;
  uploadAria: string;
  clear: string;
  pastedText: string;
  parseConflicts: string;
  cancel: string;
  sourceLabel: string;
  sourceHeader: string;
  editHistory: string;
  undo: string;
  redo: string;
  resolvedLabel: string;
  conflictFree: string;
  copy: string;
  download: string;
  resolvedAria: string;
  resolvedPlaceholder: string;
  conflictBlocksAria: string;
  noConflicts: string;
  conflictBlockCount: string;
  allCurrent: string;
  allIncoming: string;
  clearChoices: string;
  generateValidate: string;
  choiceCurrent: string;
  choiceBase: string;
  choiceIncoming: string;
  bothCurrentFirst: string;
  bothIncomingFirst: string;
  delete: string;
  custom: string;
  conflictIndex: string;
  conflictLines: string;
  customConflictAria: string;
  resolvedConflictCount: string;
  errorLocation: string;
}

type MergeConflictResolverCopyBundle = {
  ui: MergeConflictResolverCopy;
};

const zh: MergeConflictResolverCopyBundle = {
  ui: {
    example: "示例",
    upload: "上传",
    uploadAria: "上传冲突文件",
    clear: "清空",
    pastedText: "粘贴文本",
    parseConflicts: "解析冲突",
    cancel: "取消",
    sourceLabel: "冲突文本",
    sourceHeader: "包含冲突标记的文本",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
    resolvedLabel: "已校验结果",
    conflictFree: "无冲突标记",
    copy: "复制",
    download: "下载",
    resolvedAria: "已解决结果",
    resolvedPlaceholder: "解析并解决所有冲突后将在这里显示结果。",
    conflictBlocksAria: "冲突块",
    noConflicts: "未发现冲突",
    conflictBlockCount: "{count} 个冲突块",
    allCurrent: "全部 Current",
    allIncoming: "全部 Incoming",
    clearChoices: "清除选择",
    generateValidate: "生成并校验",
    choiceCurrent: "Current",
    choiceBase: "Base",
    choiceIncoming: "Incoming",
    bothCurrentFirst: "两者（Current 优先）",
    bothIncomingFirst: "两者（Incoming 优先）",
    delete: "删除",
    custom: "自定义",
    conflictIndex: "冲突 {index}",
    conflictLines: "第 {start}–{end} 行",
    customConflictAria: "冲突 {index} 自定义内容",
    resolvedConflictCount: "{count} 个冲突",
    errorLocation: " (第{line} 行)",
  },
};

const en: MergeConflictResolverCopyBundle = {
  ui: {
    example: "Example",
    upload: "Upload",
    uploadAria: "Upload conflicted file",
    clear: "Clear",
    pastedText: "Pasted text",
    parseConflicts: "Parse conflicts",
    cancel: "Cancel",
    sourceLabel: "Conflicted text",
    sourceHeader: "Text with conflict markers",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
    resolvedLabel: "Validated result",
    conflictFree: "Conflict-free",
    copy: "Copy",
    download: "Download",
    resolvedAria: "Resolved result",
    resolvedPlaceholder: "Parse and resolve every conflict to see the result.",
    conflictBlocksAria: "Conflict blocks",
    noConflicts: "No conflicts found",
    conflictBlockCount: "{count} conflict blocks",
    allCurrent: "All current",
    allIncoming: "All incoming",
    clearChoices: "Clear choices",
    generateValidate: "Generate & validate",
    choiceCurrent: "Current",
    choiceBase: "Base",
    choiceIncoming: "Incoming",
    bothCurrentFirst: "Both (current first)",
    bothIncomingFirst: "Both (incoming first)",
    delete: "Delete",
    custom: "Custom",
    conflictIndex: "Conflict {index}",
    conflictLines: "Lines {start}–{end}",
    customConflictAria: "Custom content for conflict {index}",
    resolvedConflictCount: "{count} conflicts",
    errorLocation: " (line {line})",
  },
};

export const mergeConflictResolverCopyBundle: LocalizedCopy<MergeConflictResolverCopyBundle> =
  {
    zh,
    en,
  };

export function mergeConflictResolverCopyFor(
  locale: Locale,
): MergeConflictResolverCopy {
  return localizedCopy(locale, mergeConflictResolverCopyBundle).ui;
}
