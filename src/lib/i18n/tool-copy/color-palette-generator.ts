import type {
  PaletteRole,
  PaletteScheme,
} from "@/lib/tools/color-palette-generator/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ColorPaletteGeneratorCopy {
  generate: string;
  sample: string;
  clear: string;
  input: string;
  seed: string;
  scheme: string;
  steps: string;
  gamutNotice: string;
  result: string;
  empty: string;
  mappedSummary: string;
  mapped: string;
  copySwatch: string;
  copyCss: string;
  copyJson: string;
  downloadCss: string;
  downloadJson: string;
  downloaded: string;
  schemes: Record<PaletteScheme, string>;
  roles: Record<PaletteRole, string>;
}

export interface ColorPaletteGeneratorErrorCopy {
  seed: string;
  stepsEmpty: string;
  stepsInteger: string;
  stepsRange: string;
  scheme: string;
}

type ColorPaletteGeneratorCopyBundle = {
  ui: ColorPaletteGeneratorCopy;
  errors: ColorPaletteGeneratorErrorCopy;
};

const zh: ColorPaletteGeneratorCopyBundle = {
  ui: {
    generate: "生成调色板",
    sample: "载入示例",
    clear: "清空",
    input: "生成设置",
    seed: "种子 HEX（不透明）",
    scheme: "配色方案",
    steps: "每组步数（3–12）",
    gamutNotice:
      "每个和声色按 OKLCH 从浅到深生成；超出 sRGB 的颜色仅降低 chroma，并明确标记。",
    result: "生成结果",
    empty: "选择种子色、方案和步数后生成调色板。",
    mappedSummary: "{count} 个颜色已映射到 sRGB 色域。",
    mapped: "已映射",
    copySwatch: "复制颜色 {hex}",
    copyCss: "复制 CSS",
    copyJson: "复制 JSON",
    downloadCss: "下载 CSS",
    downloadJson: "下载 JSON",
    downloaded: "已开始下载",
    schemes: {
      monochromatic: "单色",
      analogous: "类似色",
      complementary: "互补色",
      triadic: "三角色",
    },
    roles: {
      base: "基础色",
      left: "左侧类似色（−30°）",
      right: "右侧类似色（+30°）",
      complement: "互补色（+180°）",
      "triad-2": "三角色二（+120°）",
      "triad-3": "三角色三（+240°）",
    },
  },
  errors: {
    seed: "请使用不透明的 #RGB 或 #RRGGBB 颜色。",
    stepsEmpty: "请输入步数。",
    stepsInteger: "步数必须是整数。",
    stepsRange: "步数必须在 3 到 12 之间。",
    scheme: "请选择支持的配色方案。",
  },
};

const en: ColorPaletteGeneratorCopyBundle = {
  ui: {
    generate: "Generate palette",
    sample: "Load sample",
    clear: "Clear",
    input: "Generation settings",
    seed: "Seed HEX (opaque)",
    scheme: "Palette scheme",
    steps: "Steps per group (3–12)",
    gamutNotice:
      "Each harmony color becomes a light-to-dark OKLCH scale. Out-of-sRGB colors reduce chroma only and are marked.",
    result: "Generated palette",
    empty: "Choose a seed, scheme, and step count to generate a palette.",
    mappedSummary: "{count} colors were mapped into the sRGB gamut.",
    mapped: "Mapped",
    copySwatch: "Copy color {hex}",
    copyCss: "Copy CSS",
    copyJson: "Copy JSON",
    downloadCss: "Download CSS",
    downloadJson: "Download JSON",
    downloaded: "Download started",
    schemes: {
      monochromatic: "Monochromatic",
      analogous: "Analogous",
      complementary: "Complementary",
      triadic: "Triadic",
    },
    roles: {
      base: "Base",
      left: "Left analogous (−30°)",
      right: "Right analogous (+30°)",
      complement: "Complement (+180°)",
      "triad-2": "Triad two (+120°)",
      "triad-3": "Triad three (+240°)",
    },
  },
  errors: {
    seed: "Use an opaque #RGB or #RRGGBB color.",
    stepsEmpty: "Enter a step count.",
    stepsInteger: "Enter a whole number of steps.",
    stepsRange: "The step count must be between 3 and 12.",
    scheme: "Choose a supported scheme.",
  },
};

export const colorPaletteGeneratorCopyBundle: LocalizedCopy<ColorPaletteGeneratorCopyBundle> =
  { zh, en };

export function colorPaletteGeneratorCopyFor(
  locale: Locale,
): ColorPaletteGeneratorCopy {
  return localizedCopy(locale, colorPaletteGeneratorCopyBundle).ui;
}

export function colorPaletteGeneratorErrorCopyFor(
  locale: Locale,
): ColorPaletteGeneratorErrorCopy {
  return localizedCopy(locale, colorPaletteGeneratorCopyBundle).errors;
}
