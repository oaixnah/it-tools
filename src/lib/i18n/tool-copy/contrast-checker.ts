import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ContrastCheckerCopy {
  check: string;
  sample: string;
  clear: string;
  swap: string;
  input: string;
  foreground: string;
  alpha: string;
  background: string;
  alphaNotice: string;
  result: string;
  empty: string;
  preview: string;
  previewNormal: string;
  previewLarge: string;
  ratio: string;
  effective: string;
  normal: string;
  large: string;
  largeDefinition: string;
  pass: string;
  fail: string;
  copyJson: string;
  downloadJson: string;
  downloaded: string;
}

export interface ContrastCheckerErrorCopy {
  foreground: string;
  background: string;
  empty: string;
  alpha: string;
  number: string;
}

type ContrastCheckerCopyBundle = {
  ui: ContrastCheckerCopy;
  errors: ContrastCheckerErrorCopy;
};

const zh: ContrastCheckerCopyBundle = {
  ui: {
    check: "检查对比度",
    sample: "载入示例",
    clear: "清空",
    swap: "交换颜色",
    input: "颜色输入",
    foreground: "前景 HEX",
    alpha: "前景 Alpha（0–1）",
    background: "背景 HEX（不透明）",
    alphaNotice:
      "四位或八位前景 HEX 中的 Alpha 优先于独立字段；背景必须不透明。",
    result: "WCAG 2.2 结果",
    empty: "输入前景色和背景色并检查后，将在这里显示对比度等级。",
    preview: "实际文字预览",
    previewNormal: "普通文本示例",
    previewLarge: "大文本示例",
    ratio: "对比度",
    effective: "合成前景色",
    normal: "普通文本",
    large: "大文本",
    largeDefinition: "大文本指至少 18pt 的常规文本，或至少 14pt 的粗体文本。",
    pass: "通过",
    fail: "未通过",
    copyJson: "复制 JSON",
    downloadJson: "下载 JSON",
    downloaded: "已开始下载",
  },
  errors: {
    foreground: "请使用 #RGB、#RGBA、#RRGGBB 或 #RRGGBBAA。",
    background: "背景必须使用不透明的 #RGB 或 #RRGGBB。",
    empty: "请输入颜色值。",
    alpha: "前景 Alpha 必须在 0 到 1 之间。",
    number: "请输入有限十进制数。",
  },
};

const en: ContrastCheckerCopyBundle = {
  ui: {
    check: "Check contrast",
    sample: "Load sample",
    clear: "Clear",
    swap: "Swap colors",
    input: "Color input",
    foreground: "Foreground HEX",
    alpha: "Foreground Alpha (0–1)",
    background: "Background HEX (opaque)",
    alphaNotice:
      "Alpha embedded in four- or eight-digit foreground HEX takes precedence. The background must be opaque.",
    result: "WCAG 2.2 result",
    empty:
      "Enter foreground and background colors to see their contrast levels.",
    preview: "Rendered text preview",
    previewNormal: "Normal text sample",
    previewLarge: "Large text sample",
    ratio: "Contrast ratio",
    effective: "Composited foreground",
    normal: "Normal text",
    large: "Large text",
    largeDefinition: "Large text means at least 18pt regular or 14pt bold.",
    pass: "Pass",
    fail: "Fail",
    copyJson: "Copy JSON",
    downloadJson: "Download JSON",
    downloaded: "Download started",
  },
  errors: {
    foreground: "Use #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.",
    background: "Use an opaque #RGB or #RRGGBB background.",
    empty: "Enter a color value.",
    alpha: "Alpha must be between 0 and 1.",
    number: "Enter a finite decimal number.",
  },
};

export const contrastCheckerCopyBundle: LocalizedCopy<ContrastCheckerCopyBundle> =
  { zh, en };

export function contrastCheckerCopyFor(locale: Locale): ContrastCheckerCopy {
  return localizedCopy(locale, contrastCheckerCopyBundle).ui;
}

export function contrastCheckerErrorCopyFor(
  locale: Locale,
): ContrastCheckerErrorCopy {
  return localizedCopy(locale, contrastCheckerCopyBundle).errors;
}
