import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface JsonSchemaMockCopy {
  validate: string;
  generate: string;
  mock: string;
  schema: string;
  data: string;
  sample: string;
  run: string;
  example: string;
  output: string;
  copy: string;
  download: string;
  count: string;
  seed: string;
  cancel: string;
  processing: string;
  valid: string;
  invalid: string;
  editHistory: string;
  undo: string;
  redo: string;
}

type JsonSchemaMockCopyBundle = {
  ui: JsonSchemaMockCopy;
};

const zh: JsonSchemaMockCopyBundle = {
  ui: {
    validate: "校验",
    generate: "生成 Schema",
    mock: "生成 Mock",
    schema: "JSON Schema",
    data: "JSON 数据",
    sample: "JSON 样例",
    run: "运行",
    example: "示例",
    output: "输出",
    copy: "复制",
    download: "下载",
    count: "数量",
    seed: "随机种子",
    cancel: "取消",
    processing: "处理中…",
    valid: "数据符合 Schema",
    invalid: "数据不符合 Schema",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
  },
};

const en: JsonSchemaMockCopyBundle = {
  ui: {
    validate: "Validate",
    generate: "Generate schema",
    mock: "Generate mock",
    schema: "JSON Schema",
    data: "JSON data",
    sample: "JSON sample",
    run: "Run",
    example: "Example",
    output: "Output",
    copy: "Copy",
    download: "Download",
    count: "Count",
    seed: "Seed",
    cancel: "Cancel",
    processing: "Processing…",
    valid: "Data matches the schema",
    invalid: "Data does not match the schema",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
  },
};

export const jsonSchemaMockCopyBundle: LocalizedCopy<JsonSchemaMockCopyBundle> =
  {
    zh,
    en,
  };

export function jsonSchemaMockCopyFor(locale: Locale): JsonSchemaMockCopy {
  return localizedCopy(locale, jsonSchemaMockCopyBundle).ui;
}
