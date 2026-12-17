import type { LineTransformOptions } from "@/lib/tools/text/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface LineProcessorCopy {
  operation: string;
  sortDirection: string;
  ascending: string;
  descending: string;
  filterText: string;
  filterMode: string;
  includeMatches: string;
  excludeMatches: string;
  startingNumber: string;
  numberSeparator: string;
  prefix: string;
  suffix: string;
  searchText: string;
  replaceWith: string;
  caseSensitive: string;
}

export type LineProcessorOperationLabels = Record<
  LineTransformOptions["operation"],
  string
>;

type LineProcessorCopyBundle = {
  ui: LineProcessorCopy;
  operations: LineProcessorOperationLabels;
};

const zh: LineProcessorCopyBundle = {
  ui: {
    operation: "操作",
    sortDirection: "排序方向",
    ascending: "升序",
    descending: "降序",
    filterText: "筛选文本",
    filterMode: "筛选模式",
    includeMatches: "保留匹配行",
    excludeMatches: "排除匹配行",
    startingNumber: "起始编号",
    numberSeparator: "编号分隔符",
    prefix: "前缀",
    suffix: "后缀",
    searchText: "查找文本",
    replaceWith: "替换为",
    caseSensitive: "区分大小写",
  },
  operations: {
    sort: "行排序",
    deduplicate: "行去重",
    reverse: "反转行序",
    filter: "筛选行",
    number: "添加编号",
    affix: "前后缀",
    "remove-blank": "清理空行",
    replace: "批量替换",
  },
};

const en: LineProcessorCopyBundle = {
  ui: {
    operation: "Operation",
    sortDirection: "Sort direction",
    ascending: "Ascending",
    descending: "Descending",
    filterText: "Filter text",
    filterMode: "Filter mode",
    includeMatches: "Include matches",
    excludeMatches: "Exclude matches",
    startingNumber: "Starting number",
    numberSeparator: "Number separator",
    prefix: "Prefix",
    suffix: "Suffix",
    searchText: "Search text",
    replaceWith: "Replace with",
    caseSensitive: "Case sensitive",
  },
  operations: {
    sort: "Sort lines",
    deduplicate: "Remove duplicates",
    reverse: "Reverse lines",
    filter: "Filter lines",
    number: "Number lines",
    affix: "Prefix / suffix",
    "remove-blank": "Remove blank lines",
    replace: "Replace text",
  },
};

export const lineProcessorCopyBundle: LocalizedCopy<LineProcessorCopyBundle> = {
  zh,
  en,
};

export function lineProcessorCopyFor(locale: Locale): LineProcessorCopy {
  return localizedCopy(locale, lineProcessorCopyBundle).ui;
}

export function lineProcessorOperationLabelsFor(
  locale: Locale,
): LineProcessorOperationLabels {
  return localizedCopy(locale, lineProcessorCopyBundle).operations;
}
