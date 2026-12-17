import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface RetailBarcodeGeneratorCopy {
  generate: string;
  generating: string;
  cancel: string;
  sample: string;
  reset: string;
  value: string;
  placeholder: string;
  hint: string;
  symbology: string;
  ean13: string;
  ean8: string;
  upca: string;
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
  normalized: string;
  checkDigit: string;
  calculated: string;
  validated: string;
  dimensions: string;
  invalidText: string;
  invalidScale: string;
  invalidPadding: string;
  invalidForeground: string;
  invalidBackground: string;
  failed: string;
}

type RetailBarcodeGeneratorCopyBundle = {
  ui: RetailBarcodeGeneratorCopy;
};

const zh: RetailBarcodeGeneratorCopyBundle = {
  ui: {
    generate: "生成零售条码",
    generating: "正在生成…",
    cancel: "取消",
    sample: "载入示例",
    reset: "重置",
    value: "商品数字",
    placeholder: "输入纯 ASCII 数字",
    hint: "可输入不含校验位的 EAN-13 12 位、EAN-8 7 位或 UPC-A 11 位数字；也可输入含正确校验位的完整数字。输入不会被修剪或改写。",
    symbology: "条码制式",
    ean13: "EAN-13",
    ean8: "EAN-8",
    upca: "UPC-A",
    appearance: "条码外观",
    scale: "缩放",
    padding: "边距（像素）",
    foreground: "前景色",
    background: "背景色",
    includeText: "显示人类可读数字",
    privacy:
      "商品数字和条码只在当前浏览器内存中处理，不会上传，也不会写入历史、草稿或预设。",
    result: "零售条码预览",
    empty: "输入商品数字并生成条码，即可预览和导出 SVG 或 PNG。",
    previewAlt: "生成的零售条码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    pngFailed: "无法生成 PNG 文件。",
    normalized: "完整数字",
    checkDigit: "校验位",
    calculated: "已计算",
    validated: "已验证",
    dimensions: "尺寸",
    invalidText: "请输入所选制式要求的纯 ASCII 数字，并确保显式校验位正确。",
    invalidScale: "缩放必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidPadding: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "请输入有效的前景色。",
    invalidBackground: "背景色必须有效且不同于前景色。",
    failed: "无法安全生成零售条码。",
  },
};

const en: RetailBarcodeGeneratorCopyBundle = {
  ui: {
    generate: "Generate retail barcode",
    generating: "Generating…",
    cancel: "Cancel",
    sample: "Load sample",
    reset: "Reset",
    value: "Retail digits",
    placeholder: "Enter ASCII digits only",
    hint: "Enter 12 EAN-13, 7 EAN-8, or 11 UPC-A digits to calculate the check digit, or enter a complete value with a valid check digit. Input is never trimmed or rewritten.",
    symbology: "Barcode standard",
    ean13: "EAN-13",
    ean8: "EAN-8",
    upca: "UPC-A",
    appearance: "Barcode appearance",
    scale: "Scale",
    padding: "Padding (pixels)",
    foreground: "Foreground color",
    background: "Background color",
    includeText: "Show human-readable digits",
    privacy:
      "Retail digits and barcodes are processed only in browser memory, never uploaded, and never written to history, drafts, or presets.",
    result: "Retail barcode preview",
    empty:
      "Enter retail digits, then preview and export the barcode as SVG or PNG.",
    previewAlt: "Generated retail barcode preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    pngFailed: "Could not create the PNG file.",
    normalized: "Complete digits",
    checkDigit: "Check digit",
    calculated: "Calculated",
    validated: "Validated",
    dimensions: "Dimensions",
    invalidText:
      "Enter the required ASCII digits for the selected standard and ensure any supplied check digit is valid.",
    invalidScale: "Scale must be an integer from {minimum} to {maximum}.",
    invalidPadding: "Padding must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Enter a valid foreground color.",
    invalidBackground:
      "Background must be valid and differ from the foreground.",
    failed: "Could not safely generate the retail barcode.",
  },
};

export const retailBarcodeGeneratorCopyBundle: LocalizedCopy<RetailBarcodeGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function retailBarcodeGeneratorCopyFor(
  locale: Locale,
): RetailBarcodeGeneratorCopy {
  return localizedCopy(locale, retailBarcodeGeneratorCopyBundle).ui;
}
