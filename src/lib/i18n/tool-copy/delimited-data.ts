import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface DelimitedDataCopy {
  fullTableWorkspace: string;
}

export interface AdvancedTableWorkbenchCopy {
  back: string;
  single: string;
  merge: string;
  split: string;
  parse: string;
  input: string;
  secondary: string;
  source: string;
  export: string;
  file: string;
  table: string;
  column: string;
  rename: string;
  type: string;
  apply: string;
  remove: string;
  left: string;
  right: string;
  dedupe: string;
  append: string;
  inner: string;
  leftJoin: string;
  full: string;
  rows: string;
  group: string;
  runSplit: string;
  processing: string;
  cancel: string;
  copy: string;
  download: string;
  sheet: string;
}

type DelimitedDataCopyBundle = {
  ui: DelimitedDataCopy;
  advanced: AdvancedTableWorkbenchCopy;
};

const zh: DelimitedDataCopyBundle = {
  ui: {
    fullTableWorkspace: "完整表格工作台",
  },
  advanced: {
    back: "基础查看",
    single: "清洗与转换",
    merge: "合并",
    split: "拆分",
    parse: "解析",
    input: "主数据",
    secondary: "第二数据源",
    source: "输入格式",
    export: "导出",
    file: "选择文件",
    table: "表格预览",
    column: "列",
    rename: "重命名",
    type: "类型",
    apply: "应用转换",
    remove: "删除列",
    left: "左移",
    right: "右移",
    dedupe: "按列去重",
    append: "追加",
    inner: "内连接",
    leftJoin: "左连接",
    full: "全连接",
    rows: "每份行数",
    group: "按列值",
    runSplit: "拆分",
    processing: "处理中…",
    cancel: "取消",
    copy: "复制",
    download: "下载",
    sheet: "工作表",
  },
};

const en: DelimitedDataCopyBundle = {
  ui: {
    fullTableWorkspace: "Full table workspace",
  },
  advanced: {
    back: "Basic viewer",
    single: "Clean & convert",
    merge: "Merge",
    split: "Split",
    parse: "Parse",
    input: "Primary data",
    secondary: "Second source",
    source: "Input format",
    export: "Export",
    file: "Choose file",
    table: "Table preview",
    column: "Column",
    rename: "Rename",
    type: "Type",
    apply: "Apply transform",
    remove: "Remove column",
    left: "Move left",
    right: "Move right",
    dedupe: "Deduplicate by column",
    append: "Append",
    inner: "Inner join",
    leftJoin: "Left join",
    full: "Full join",
    rows: "Rows per part",
    group: "Group by column",
    runSplit: "Split",
    processing: "Processing…",
    cancel: "Cancel",
    copy: "Copy",
    download: "Download",
    sheet: "Worksheet",
  },
};

export const delimitedDataCopyBundle: LocalizedCopy<DelimitedDataCopyBundle> = {
  zh,
  en,
};

export function delimitedDataCopyFor(locale: Locale): DelimitedDataCopy {
  return localizedCopy(locale, delimitedDataCopyBundle).ui;
}

export function advancedTableWorkbenchCopyFor(
  locale: Locale,
): AdvancedTableWorkbenchCopy {
  return localizedCopy(locale, delimitedDataCopyBundle).advanced;
}
