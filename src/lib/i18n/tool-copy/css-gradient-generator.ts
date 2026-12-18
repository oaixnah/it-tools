import type { RadialGradientPosition } from "@/lib/tools/css-gradient-generator/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CssGradientGeneratorCopy {
  generate: string;
  sample: string;
  clear: string;
  input: string;
  type: string;
  linear: string;
  radial: string;
  angle: string;
  shape: string;
  circle: string;
  ellipse: string;
  position: string;
  stops: string;
  stop: string;
  color: string;
  stopPosition: string;
  removeStop: string;
  addStop: string;
  sortingNotice: string;
  result: string;
  empty: string;
  preview: string;
  normalizedStops: string;
  sourceStop: string;
  copyCss: string;
  copyJson: string;
  downloadCss: string;
  downloadJson: string;
  downloaded: string;
  positions: Record<RadialGradientPosition, string>;
}

export interface CssGradientGeneratorErrorCopy {
  type: string;
  angleEmpty: string;
  angleInvalid: string;
  angleRange: string;
  shape: string;
  radialPosition: string;
  stopCount: string;
  colorEmpty: string;
  colorInvalid: string;
  positionEmpty: string;
  positionInvalid: string;
  positionRange: string;
}

type CssGradientGeneratorCopyBundle = {
  ui: CssGradientGeneratorCopy;
  errors: CssGradientGeneratorErrorCopy;
};

const zh: CssGradientGeneratorCopyBundle = {
  ui: {
    generate: "生成渐变",
    sample: "载入示例",
    clear: "清空",
    input: "渐变设置",
    type: "渐变类型",
    linear: "线性",
    radial: "径向",
    angle: "角度（0–360°）",
    shape: "径向形状",
    circle: "圆形",
    ellipse: "椭圆",
    position: "径向位置",
    stops: "色标（2–12）",
    stop: "色标 {index}",
    color: "HEX 颜色",
    stopPosition: "位置（%）",
    removeStop: "移除色标",
    addStop: "添加色标",
    sortingNotice: "生成时按位置稳定排序；同位置色标保留输入顺序，可生成硬边。",
    result: "生成结果",
    empty: "设置渐变类型和至少两个色标后生成预览。",
    preview: "渐变预览",
    normalizedStops: "规范化色标顺序",
    sourceStop: "原色标 {index}",
    copyCss: "复制 CSS",
    copyJson: "复制 JSON",
    downloadCss: "下载 CSS",
    downloadJson: "下载 JSON",
    downloaded: "已开始下载",
    positions: {
      center: "居中",
      top: "顶部",
      "top-right": "右上",
      right: "右侧",
      "bottom-right": "右下",
      bottom: "底部",
      "bottom-left": "左下",
      left: "左侧",
      "top-left": "左上",
    },
  },
  errors: {
    type: "请选择支持的渐变类型。",
    angleEmpty: "请输入角度。",
    angleInvalid: "角度必须是有限十进制数。",
    angleRange: "角度必须在 0 到 360 之间。",
    shape: "请选择支持的径向形状。",
    radialPosition: "请选择支持的径向位置。",
    stopCount: "请使用 2 到 12 个色标。",
    colorEmpty: "请输入色标颜色。",
    colorInvalid: "请使用 #RGB、#RGBA、#RRGGBB 或 #RRGGBBAA。",
    positionEmpty: "请输入色标位置。",
    positionInvalid: "色标位置必须是有限十进制数。",
    positionRange: "色标位置必须在 0 到 100 之间。",
  },
};

const en: CssGradientGeneratorCopyBundle = {
  ui: {
    generate: "Generate gradient",
    sample: "Load sample",
    clear: "Clear",
    input: "Gradient settings",
    type: "Gradient type",
    linear: "Linear",
    radial: "Radial",
    angle: "Angle (0–360°)",
    shape: "Radial shape",
    circle: "Circle",
    ellipse: "Ellipse",
    position: "Radial position",
    stops: "Color stops (2–12)",
    stop: "Stop {index}",
    color: "HEX color",
    stopPosition: "Position (%)",
    removeStop: "Remove stop",
    addStop: "Add stop",
    sortingNotice:
      "Stops are stably sorted by position. Equal positions preserve input order for hard edges.",
    result: "Generated gradient",
    empty: "Set a gradient type and at least two stops to generate a preview.",
    preview: "Gradient preview",
    normalizedStops: "Normalized stop order",
    sourceStop: "Source stop {index}",
    copyCss: "Copy CSS",
    copyJson: "Copy JSON",
    downloadCss: "Download CSS",
    downloadJson: "Download JSON",
    downloaded: "Download started",
    positions: {
      center: "Center",
      top: "Top",
      "top-right": "Top right",
      right: "Right",
      "bottom-right": "Bottom right",
      bottom: "Bottom",
      "bottom-left": "Bottom left",
      left: "Left",
      "top-left": "Top left",
    },
  },
  errors: {
    type: "Choose a supported gradient type.",
    angleEmpty: "Enter an angle.",
    angleInvalid: "Enter a finite decimal angle.",
    angleRange: "The angle must be between 0 and 360.",
    shape: "Choose a supported radial shape.",
    radialPosition: "Choose a supported radial position.",
    stopCount: "Use between 2 and 12 stops.",
    colorEmpty: "Enter a stop color.",
    colorInvalid: "Use #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.",
    positionEmpty: "Enter a stop position.",
    positionInvalid: "Enter a finite decimal stop position.",
    positionRange: "The stop position must be between 0 and 100.",
  },
};

export const cssGradientGeneratorCopyBundle: LocalizedCopy<CssGradientGeneratorCopyBundle> =
  { zh, en };

export function cssGradientGeneratorCopyFor(
  locale: Locale,
): CssGradientGeneratorCopy {
  return localizedCopy(locale, cssGradientGeneratorCopyBundle).ui;
}

export function cssGradientGeneratorErrorCopyFor(
  locale: Locale,
): CssGradientGeneratorErrorCopy {
  return localizedCopy(locale, cssGradientGeneratorCopyBundle).errors;
}
