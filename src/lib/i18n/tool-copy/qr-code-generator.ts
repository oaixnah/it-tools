import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface QrCodeGeneratorCopy {
  generate: string;
  generating: string;
  sample: string;
  clear: string;
  input: string;
  inputPlaceholder: string;
  errorCorrection: string;
  margin: string;
  foreground: string;
  background: string;
  privacy: string;
  result: string;
  empty: string;
  previewAlt: string;
  downloadSvg: string;
  downloadPng: string;
  downloaded: string;
  bytes: string;
  version: string;
  modules: string;
  emptyInput: string;
  invalidLevel: string;
  invalidMargin: string;
  invalidForeground: string;
  invalidBackground: string;
  tooLarge: string;
  renderFailed: string;
}

type QrCodeGeneratorCopyBundle = {
  ui: QrCodeGeneratorCopy;
};

const zh: QrCodeGeneratorCopyBundle = {
  ui: {
    generate: "生成二维码",
    generating: "正在生成…",
    sample: "载入示例",
    clear: "清空",
    input: "UTF-8 文本",
    inputPlaceholder: "输入要编码到二维码中的文本",
    errorCorrection: "纠错级别",
    margin: "边距（模块）",
    foreground: "前景色",
    background: "背景色",
    privacy:
      "文本和二维码只在当前浏览器内存中处理，不会上传、访问其中的 URL，也不会保存到草稿、预设或执行历史。",
    result: "二维码预览",
    empty: "输入文本并生成二维码，即可预览和导出 SVG 或 PNG。",
    previewAlt: "生成的二维码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    bytes: "UTF-8 字节",
    version: "QR 版本",
    modules: "模块",
    emptyInput: "请输入要编码的文本。",
    invalidLevel: "请选择 L、M、Q 或 H 纠错级别。",
    invalidMargin: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "前景色必须是六位十六进制颜色。",
    invalidBackground: "背景色必须是六位十六进制颜色，并且不能与前景色相同。",
    tooLarge: "当前文本超过所选纠错级别的 QR 版本 40 容量。",
    renderFailed: "无法生成二维码输出。",
  },
};

const en: QrCodeGeneratorCopyBundle = {
  ui: {
    generate: "Generate QR code",
    generating: "Generating…",
    sample: "Load sample",
    clear: "Clear",
    input: "UTF-8 text",
    inputPlaceholder: "Enter text to encode in the QR code",
    errorCorrection: "Error correction level",
    margin: "Margin (modules)",
    foreground: "Foreground color",
    background: "Background color",
    privacy:
      "Text and QR codes are processed only in this browser's memory. Nothing is uploaded, embedded URLs are never visited, and drafts, presets, and execution history are disabled.",
    result: "QR code preview",
    empty:
      "Enter text and generate a QR code to preview and export SVG or PNG.",
    previewAlt: "Generated QR code preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    bytes: "UTF-8 bytes",
    version: "QR version",
    modules: "modules",
    emptyInput: "Enter text to encode.",
    invalidLevel: "Choose error correction level L, M, Q, or H.",
    invalidMargin: "Margin must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Foreground must be a six-digit hexadecimal color.",
    invalidBackground:
      "Background must be a six-digit hexadecimal color and differ from the foreground.",
    tooLarge:
      "The text exceeds QR version 40 capacity for this error correction level.",
    renderFailed: "Could not generate the QR code output.",
  },
};

export const qrCodeGeneratorCopyBundle: LocalizedCopy<QrCodeGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function qrCodeGeneratorCopyFor(locale: Locale): QrCodeGeneratorCopy {
  return localizedCopy(locale, qrCodeGeneratorCopyBundle).ui;
}
