import type { TextGeneratorKind } from "@/lib/tools/text-generator/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface TextGeneratorCopy {
  offlineNotice: string;
  input: string;
  code: string;
  separator: string;
  lowercase: string;
  asciiOnly: string;
  maxLength: string;
  unit: string;
  words: string;
  sentences: string;
  paragraphs: string;
  count: string;
  seed: string;
  classicStart: string;
  font: string;
  width: string;
  target: string;
  name: string;
  trigger: string;
  scope: string;
  description: string;
  upload: string;
  uploadAria: string;
  generate: string;
  cancel: string;
  loremHint: string;
  generatedOutput: string;
  copy: string;
  download: string;
  outputPlaceholder: string;
}

export type TextGeneratorKindLabels = Readonly<
  Record<TextGeneratorKind, string>
>;

type TextGeneratorCopyBundle = {
  ui: TextGeneratorCopy;
  kindLabels: TextGeneratorKindLabels;
};

const zh: TextGeneratorCopyBundle = {
  ui: {
    offlineNotice:
      "生成引擎会在首次在线使用时下载，并保存在浏览器中供后续离线使用。",
    input: "输入",
    code: "代码",
    separator: "分隔符",
    lowercase: "小写",
    asciiOnly: "仅 ASCII",
    maxLength: "最大长度",
    unit: "单位",
    words: "词",
    sentences: "句",
    paragraphs: "段",
    count: "数量",
    seed: "种子",
    classicStart: "经典开头",
    font: "字体",
    width: "宽度",
    target: "目标",
    name: "名称",
    trigger: "触发词",
    scope: "作用域",
    description: "描述",
    upload: "上传",
    uploadAria: "上传文本文件",
    generate: "生成",
    cancel: "取消",
    loremHint: "设置参数后生成确定性的占位文本。",
    generatedOutput: "生成结果",
    copy: "复制",
    download: "下载",
    outputPlaceholder: "结果将在这里显示",
  },
  kindLabels: {
    slug: "Slug",
    lorem: "Lorem Ipsum",
    "ascii-art": "ASCII Art",
    snippet: "编辑器片段",
  },
};

const en: TextGeneratorCopyBundle = {
  ui: {
    offlineNotice:
      "The generation engine downloads on first online use and is then cached for offline use.",
    input: "Input",
    code: "Code",
    separator: "Separator",
    lowercase: "Lowercase",
    asciiOnly: "ASCII only",
    maxLength: "Maximum length",
    unit: "Unit",
    words: "Words",
    sentences: "Sentences",
    paragraphs: "Paragraphs",
    count: "Count",
    seed: "Seed",
    classicStart: "Classic opening",
    font: "Font",
    width: "Width",
    target: "Target",
    name: "Name",
    trigger: "Trigger",
    scope: "Scope",
    description: "Description",
    upload: "Upload",
    uploadAria: "Upload text file",
    generate: "Generate",
    cancel: "Cancel",
    loremHint: "Choose parameters to generate deterministic placeholder text.",
    generatedOutput: "Generated output",
    copy: "Copy",
    download: "Download",
    outputPlaceholder: "Output appears here",
  },
  kindLabels: {
    slug: "Slug",
    lorem: "Lorem Ipsum",
    "ascii-art": "ASCII Art",
    snippet: "Editor snippet",
  },
};

export const textGeneratorCopyBundle: LocalizedCopy<TextGeneratorCopyBundle> = {
  zh,
  en,
};

export function textGeneratorCopyFor(locale: Locale): TextGeneratorCopy {
  return localizedCopy(locale, textGeneratorCopyBundle).ui;
}

export function textGeneratorKindLabelsFor(
  locale: Locale,
): TextGeneratorKindLabels {
  return localizedCopy(locale, textGeneratorCopyBundle).kindLabels;
}
