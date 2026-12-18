import type { UnicodeToolRequest } from "@/lib/tools/unicode/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export type UnicodeInspectorMode = UnicodeToolRequest["kind"];

export interface UnicodeInspectorCopy {
  fileRequired: string;
  fileReadError: string;
  queryAria: string;
  queryPlaceholder: string;
  chooseFile: string;
  uploadAria: string;
  noFileSelected: string;
  lookupAction: string;
  analyzeAction: string;
  cancel: string;
  copyReport: string;
  downloadReport: string;
  textToInspect: string;
  resultsAria: string;
  resultsEmpty: string;
  lookupCount: string;
  noMatches: string;
  bidi: string;
  aliases: string;
  found: string;
  highRisk: string;
  mediumRisk: string;
  infoRisk: string;
  truncated: string;
  visibleEscapedText: string;
  position: string;
  character: string;
  risk: string;
  reason: string;
  bomNone: string;
  strictUtf8Valid: string;
  strictUtf8Invalid: string;
  candidates: string;
  hexPreview: string;
}

export type UnicodeInspectorModeLabels = Readonly<
  Record<UnicodeInspectorMode, string>
>;

type UnicodeInspectorCopyBundle = {
  ui: UnicodeInspectorCopy;
  modeLabels: UnicodeInspectorModeLabels;
};

const zh: UnicodeInspectorCopyBundle = {
  ui: {
    fileRequired: "请选择一个文件。",
    fileReadError: "无法读取该文件",
    queryAria: "字符、码点或名称",
    queryPlaceholder: "例如 A、U+0041、65 或 LATIN CAPITAL",
    chooseFile: "选择文件",
    uploadAria: "上传待检测文件",
    noFileSelected: "尚未选择文件",
    lookupAction: "查询",
    analyzeAction: "分析",
    cancel: "取消",
    copyReport: "复制报告",
    downloadReport: "下载报告",
    textToInspect: "待检查文本",
    resultsAria: "Unicode 结果",
    resultsEmpty: "结果将在这里显示。",
    lookupCount: "Unicode {version} · {count} 项",
    noMatches: "没有匹配结果。",
    bidi: "双向",
    aliases: "别名",
    found: "发现",
    highRisk: "高风险",
    mediumRisk: "中等",
    infoRisk: "提示",
    truncated: "明细仅显示前 10,000 项，统计仍为完整结果。",
    visibleEscapedText: "可视化转义文本",
    position: "位置",
    character: "字符",
    risk: "风险",
    reason: "原因",
    bomNone: "无",
    strictUtf8Valid: "严格有效",
    strictUtf8Invalid: "无效",
    candidates: "候选编码",
    hexPreview: "十六进制预览",
  },
  modeLabels: {
    lookup: "字符查询",
    inspect: "不可见字符",
    "detect-encoding": "编码检测",
  },
};

const en: UnicodeInspectorCopyBundle = {
  ui: {
    fileRequired: "Choose a file first.",
    fileReadError: "Could not read the file",
    queryAria: "Character, code point, or name",
    queryPlaceholder: "For example A, U+0041, 65, or LATIN CAPITAL",
    chooseFile: "Choose file",
    uploadAria: "Upload file to detect",
    noFileSelected: "No file selected",
    lookupAction: "Lookup",
    analyzeAction: "Analyze",
    cancel: "Cancel",
    copyReport: "Copy report",
    downloadReport: "Download report",
    textToInspect: "Text to inspect",
    resultsAria: "Unicode results",
    resultsEmpty: "Results appear here.",
    lookupCount: "Unicode {version} · {count} results",
    noMatches: "No matching characters.",
    bidi: "Bidi",
    aliases: "Aliases",
    found: "Found",
    highRisk: "high",
    mediumRisk: "medium",
    infoRisk: "info",
    truncated:
      "Only the first 10,000 findings are listed; totals remain complete.",
    visibleEscapedText: "Visible escaped text",
    position: "Position",
    character: "Character",
    risk: "Risk",
    reason: "Reason",
    bomNone: "none",
    strictUtf8Valid: "strictly valid",
    strictUtf8Invalid: "invalid",
    candidates: "Encoding candidates",
    hexPreview: "Hex preview",
  },
  modeLabels: {
    lookup: "Character lookup",
    inspect: "Invisible characters",
    "detect-encoding": "Encoding detection",
  },
};

export const unicodeInspectorCopyBundle: LocalizedCopy<UnicodeInspectorCopyBundle> =
  {
    zh,
    en,
  };

export function unicodeInspectorCopyFor(locale: Locale): UnicodeInspectorCopy {
  return localizedCopy(locale, unicodeInspectorCopyBundle).ui;
}

export function unicodeInspectorModeLabelsFor(
  locale: Locale,
): UnicodeInspectorModeLabels {
  return localizedCopy(locale, unicodeInspectorCopyBundle).modeLabels;
}
