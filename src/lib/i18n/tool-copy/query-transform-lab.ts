import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface QueryTransformLabCopy {
  run: string;
  input: string;
  expression: string;
  output: string;
  namespaces: string;
  parameters: string;
  copy: string;
  download: string;
  cancel: string;
  processing: string;
  editHistory: string;
  undo: string;
  redo: string;
}

type QueryTransformLabCopyBundle = {
  ui: QueryTransformLabCopy;
};

const zh: QueryTransformLabCopyBundle = {
  ui: {
    run: "运行",
    input: "输入",
    expression: "表达式 / 样式表",
    output: "输出",
    namespaces: "命名空间 JSON",
    parameters: "参数 JSON",
    copy: "复制",
    download: "下载",
    cancel: "取消",
    processing: "处理中…",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
  },
};

const en: QueryTransformLabCopyBundle = {
  ui: {
    run: "Run",
    input: "Input",
    expression: "Expression / stylesheet",
    output: "Output",
    namespaces: "Namespace JSON",
    parameters: "Parameter JSON",
    copy: "Copy",
    download: "Download",
    cancel: "Cancel",
    processing: "Processing…",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
  },
};

export const queryTransformLabCopyBundle: LocalizedCopy<QueryTransformLabCopyBundle> =
  {
    zh,
    en,
  };

export function queryTransformLabCopyFor(
  locale: Locale,
): QueryTransformLabCopy {
  return localizedCopy(locale, queryTransformLabCopyBundle).ui;
}
