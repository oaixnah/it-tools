import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface LinearBarcodeGeneratorCopy {
  generate: string;
  generating: string;
  cancel: string;
  sample: string;
  reset: string;
  value: string;
  placeholder: string;
  hint: string;
  symbology: string;
  code128: string;
  code39: string;
  appearance: string;
  scale: string;
  padding: string;
  foreground: string;
  background: string;
  includeText: string;
  privacy: string;
  result: string;
  empty: string;
  previewAlt: string;
  downloadSvg: string;
  downloadPng: string;
  downloaded: string;
  pngFailed: string;
  dimensions: string;
  svgSize: string;
  invalidText: string;
  invalidScale: string;
  invalidPadding: string;
  invalidForeground: string;
  invalidBackground: string;
  failed: string;
}

type LinearBarcodeGeneratorCopyBundle = {
  ui: LinearBarcodeGeneratorCopy;
};

const zh: LinearBarcodeGeneratorCopyBundle = {
  ui: {
    generate: "生成线性条码",
    generating: "正在生成…",
    cancel: "取消",
    sample: "载入示例",
    reset: "重置",
    value: "条码内容",
    placeholder: "输入可打印 ASCII 文本",
    hint: "Code 128 支持最多 128 字节的可打印 ASCII；Code 39 仅支持大写字母、数字、空格和 -. $/+%。",
    symbology: "条码制式",
    code128: "Code 128",
    code39: "Code 39",
    appearance: "条码外观",
    scale: "缩放",
    padding: "边距（像素）",
    foreground: "前景色",
    background: "背景色",
    includeText: "显示人类可读文本",
    privacy:
      "条码内容和输出只在当前浏览器内存中处理，不会上传，也不会写入历史、草稿或预设。",
    result: "线性条码预览",
    empty: "输入内容并生成条码，即可预览和导出 SVG 或 PNG。",
    previewAlt: "生成的线性条码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    pngFailed: "无法生成 PNG 文件。",
    dimensions: "尺寸",
    svgSize: "SVG 字节",
    invalidText: "请输入符合所选条码制式的内容。",
    invalidScale: "缩放必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidPadding: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "请输入有效的前景色。",
    invalidBackground: "背景色必须有效且不同于前景色。",
    failed: "无法安全生成条码。",
  },
};

const en: LinearBarcodeGeneratorCopyBundle = {
  ui: {
    generate: "Generate linear barcode",
    generating: "Generating…",
    cancel: "Cancel",
    sample: "Load sample",
    reset: "Reset",
    value: "Barcode value",
    placeholder: "Enter printable ASCII text",
    hint: "Code 128 accepts up to 128 bytes of printable ASCII. Code 39 accepts uppercase letters, digits, spaces, and -. $/+%.",
    symbology: "Barcode standard",
    code128: "Code 128",
    code39: "Code 39",
    appearance: "Barcode appearance",
    scale: "Scale",
    padding: "Padding (pixels)",
    foreground: "Foreground color",
    background: "Background color",
    includeText: "Show human-readable text",
    privacy:
      "Barcode values and outputs are processed only in browser memory, never uploaded, and never written to history, drafts, or presets.",
    result: "Linear barcode preview",
    empty: "Enter a value, then preview and export the barcode as SVG or PNG.",
    previewAlt: "Generated linear barcode preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    pngFailed: "Could not create the PNG file.",
    dimensions: "Dimensions",
    svgSize: "SVG bytes",
    invalidText: "Enter a value supported by the selected barcode standard.",
    invalidScale: "Scale must be an integer from {minimum} to {maximum}.",
    invalidPadding: "Padding must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Enter a valid foreground color.",
    invalidBackground:
      "Background must be valid and differ from the foreground.",
    failed: "Could not safely generate the barcode.",
  },
};

export const linearBarcodeGeneratorCopyBundle: LocalizedCopy<LinearBarcodeGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function linearBarcodeGeneratorCopyFor(
  locale: Locale,
): LinearBarcodeGeneratorCopy {
  return localizedCopy(locale, linearBarcodeGeneratorCopyBundle).ui;
}
