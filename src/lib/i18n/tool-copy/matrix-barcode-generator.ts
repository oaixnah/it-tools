import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface MatrixBarcodeGeneratorCopy {
  generate: string;
  generating: string;
  cancel: string;
  sample: string;
  reset: string;
  value: string;
  placeholder: string;
  hint: string;
  symbology: string;
  datamatrix: string;
  pdf417: string;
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
  bytes: string;
  dimensions: string;
  invalidText: string;
  invalidScale: string;
  invalidPadding: string;
  invalidForeground: string;
  invalidBackground: string;
  failed: string;
}

type MatrixBarcodeGeneratorCopyBundle = {
  ui: MatrixBarcodeGeneratorCopy;
};

const zh: MatrixBarcodeGeneratorCopyBundle = {
  ui: {
    generate: "生成矩阵条码",
    generating: "正在生成…",
    cancel: "取消",
    sample: "载入示例",
    reset: "重置",
    value: "条码文本",
    placeholder: "输入本地编码的 UTF-8 文本",
    hint: "支持 1–{maximum} 个 UTF-8 字节；保留换行和首尾空白，拒绝 NUL。Data Matrix 使用 ECC 200，PDF417 使用受控默认纠错与布局。",
    symbology: "条码制式",
    datamatrix: "Data Matrix",
    pdf417: "PDF417",
    appearance: "条码外观",
    scale: "缩放",
    padding: "边距（像素）",
    foreground: "前景色",
    background: "背景色",
    includeText: "显示人类可读文本",
    privacy:
      "文本和条码只在当前浏览器内存中处理，不会上传，也不会写入历史、草稿或预设。",
    result: "矩阵条码预览",
    empty: "输入文本并生成条码，即可预览和导出 SVG 或 PNG。",
    previewAlt: "生成的矩阵条码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    pngFailed: "无法生成 PNG 文件。",
    bytes: "UTF-8 字节",
    dimensions: "尺寸",
    invalidText:
      "请输入不含 NUL、Unicode 有效且不超过 {maximum} 个 UTF-8 字节的文本。",
    invalidScale: "缩放必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidPadding: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "请输入有效的前景色。",
    invalidBackground: "背景色必须有效且不同于前景色。",
    failed: "无法安全生成矩阵条码。",
  },
};

const en: MatrixBarcodeGeneratorCopyBundle = {
  ui: {
    generate: "Generate matrix barcode",
    generating: "Generating…",
    cancel: "Cancel",
    sample: "Load sample",
    reset: "Reset",
    value: "Barcode text",
    placeholder: "Enter UTF-8 text to encode locally",
    hint: "Accepts 1–{maximum} UTF-8 bytes. Newlines and surrounding whitespace are preserved; NUL is rejected. Data Matrix uses ECC 200, while PDF417 uses controlled default error correction and layout.",
    symbology: "Barcode standard",
    datamatrix: "Data Matrix",
    pdf417: "PDF417",
    appearance: "Barcode appearance",
    scale: "Scale",
    padding: "Padding (pixels)",
    foreground: "Foreground color",
    background: "Background color",
    includeText: "Show human-readable text",
    privacy:
      "Text and barcodes are processed only in browser memory, never uploaded, and never written to history, drafts, or presets.",
    result: "Matrix barcode preview",
    empty: "Enter text, then preview and export the barcode as SVG or PNG.",
    previewAlt: "Generated matrix barcode preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    pngFailed: "Could not create the PNG file.",
    bytes: "UTF-8 bytes",
    dimensions: "Dimensions",
    invalidText:
      "Enter valid Unicode text without NUL, up to {maximum} UTF-8 bytes.",
    invalidScale: "Scale must be an integer from {minimum} to {maximum}.",
    invalidPadding: "Padding must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Enter a valid foreground color.",
    invalidBackground:
      "Background must be valid and differ from the foreground.",
    failed: "Could not safely generate the matrix barcode.",
  },
};

export const matrixBarcodeGeneratorCopyBundle: LocalizedCopy<MatrixBarcodeGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function matrixBarcodeGeneratorCopyFor(
  locale: Locale,
): MatrixBarcodeGeneratorCopy {
  return localizedCopy(locale, matrixBarcodeGeneratorCopyBundle).ui;
}
