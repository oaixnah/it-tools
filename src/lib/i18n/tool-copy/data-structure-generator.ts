import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface DataStructureGeneratorCopy {
  input: string;
  output: string;
  source: string;
  language: string;
  root: string;
  generate: string;
  processing: string;
  cancel: string;
  copy: string;
  download: string;
  editHistory: string;
  undo: string;
  redo: string;
}

type DataStructureGeneratorCopyBundle = {
  ui: DataStructureGeneratorCopy;
};

const zh: DataStructureGeneratorCopyBundle = {
  ui: {
    input: "输入",
    output: "模型代码",
    source: "源格式",
    language: "目标语言",
    root: "根类型",
    generate: "生成",
    processing: "生成中…",
    cancel: "取消",
    copy: "复制",
    download: "下载",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
  },
};

const en: DataStructureGeneratorCopyBundle = {
  ui: {
    input: "Input",
    output: "Model code",
    source: "Source format",
    language: "Target language",
    root: "Root type",
    generate: "Generate",
    processing: "Generating…",
    cancel: "Cancel",
    copy: "Copy",
    download: "Download",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
  },
};

export const dataStructureGeneratorCopyBundle: LocalizedCopy<DataStructureGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function dataStructureGeneratorCopyFor(
  locale: Locale,
): DataStructureGeneratorCopy {
  return localizedCopy(locale, dataStructureGeneratorCopyBundle).ui;
}
