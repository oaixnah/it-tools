import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ColorConverterFieldCopy {
  r: string;
  g: string;
  b: string;
  h: string;
  s: string;
  l: string;
  v: string;
  c: string;
  m: string;
  y: string;
  k: string;
  oklchL: string;
  oklchC: string;
}

export interface ColorConverterCopy {
  model: string;
  convert: string;
  sample: string;
  clear: string;
  input: string;
  result: string;
  preview: string;
  empty: string;
  alpha: string;
  hex: string;
  embeddedAlpha: string;
  cmykNotice: string;
  copy: string;
  copyCss: string;
  copyJson: string;
  downloadCss: string;
  downloadJson: string;
  downloaded: string;
  fields: ColorConverterFieldCopy;
}

export interface ColorConverterErrorCopy {
  empty: string;
  number: string;
  range: string;
  hex: string;
  gamut: string;
}

type ColorConverterCopyBundle = {
  ui: ColorConverterCopy;
  errors: ColorConverterErrorCopy;
};

const zh: ColorConverterCopyBundle = {
  ui: {
    model: "输入颜色模型",
    convert: "转换",
    sample: "载入示例",
    clear: "清空",
    input: "结构化输入",
    result: "转换结果",
    preview: "颜色预览",
    empty: "输入颜色并点击转换后，将在这里显示六种颜色表示。",
    alpha: "Alpha（0–1）",
    hex: "HEX",
    embeddedAlpha: "四位或八位 HEX 中的 Alpha 优先于单独的 Alpha 字段。",
    cmykNotice:
      "CMYK 是无 ICC 配置的通用数学近似；超出 sRGB 色域的 OKLCH 会被阻止，不会静默裁剪。",
    copy: "复制",
    copyCss: "复制 CSS",
    copyJson: "复制 JSON",
    downloadCss: "下载 CSS",
    downloadJson: "下载 JSON",
    downloaded: "已开始下载",
    fields: {
      r: "R (0–255)",
      g: "G (0–255)",
      b: "B (0–255)",
      h: "H（0–360°）",
      s: "S (0–100%)",
      l: "L (0–100%)",
      v: "V (0–100%)",
      c: "C (0–100%)",
      m: "M (0–100%)",
      y: "Y (0–100%)",
      k: "K (0–100%)",
      oklchL: "L (0–1)",
      oklchC: "C（≥ 0）",
    },
  },
  errors: {
    empty: "请输入值。",
    number: "请输入有限十进制数。",
    range: "输入值超出允许范围。",
    hex: "请使用 #RGB、#RGBA、#RRGGBB 或 #RRGGBBAA。",
    gamut: "此 OKLCH 颜色超出 sRGB 色域；未进行裁剪。",
  },
};

const en: ColorConverterCopyBundle = {
  ui: {
    model: "Input color model",
    convert: "Convert",
    sample: "Load sample",
    clear: "Clear",
    input: "Structured input",
    result: "Conversion result",
    preview: "Color preview",
    empty: "Enter a color and choose Convert to see all six representations.",
    alpha: "Alpha (0–1)",
    hex: "HEX",
    embeddedAlpha:
      "Alpha embedded in four- or eight-digit HEX takes precedence.",
    cmykNotice:
      "CMYK is a generic mathematical approximation without an ICC profile. Out-of-sRGB OKLCH input is blocked instead of silently clipped.",
    copy: "Copy",
    copyCss: "Copy CSS",
    copyJson: "Copy JSON",
    downloadCss: "Download CSS",
    downloadJson: "Download JSON",
    downloaded: "Download started",
    fields: {
      r: "R (0–255)",
      g: "G (0–255)",
      b: "B (0–255)",
      h: "H (0–360°)",
      s: "S (0–100%)",
      l: "L (0–100%)",
      v: "V (0–100%)",
      c: "C (0–100%)",
      m: "M (0–100%)",
      y: "Y (0–100%)",
      k: "K (0–100%)",
      oklchL: "L (0–1)",
      oklchC: "C (≥ 0)",
    },
  },
  errors: {
    empty: "Enter a value.",
    number: "Enter a finite decimal number.",
    range: "The value is outside its range.",
    hex: "Use #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.",
    gamut:
      "This OKLCH color is outside the sRGB gamut; no clipping was applied.",
  },
};

export const colorConverterCopyBundle: LocalizedCopy<ColorConverterCopyBundle> =
  { zh, en };

export function colorConverterCopyFor(locale: Locale): ColorConverterCopy {
  return localizedCopy(locale, colorConverterCopyBundle).ui;
}

export function colorConverterErrorCopyFor(
  locale: Locale,
): ColorConverterErrorCopy {
  return localizedCopy(locale, colorConverterCopyBundle).errors;
}
