import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PhoneQrGeneratorCopy {
  generate: string;
  generating: string;
  sample: string;
  clear: string;
  phone: string;
  placeholder: string;
  hint: string;
  appearance: string;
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
  normalized: string;
  bytes: string;
  version: string;
  modules: string;
  invalidPhone: string;
  invalidMargin: string;
  invalidForeground: string;
  invalidBackground: string;
  tooLarge: string;
  renderFailed: string;
}

type PhoneQrGeneratorCopyBundle = {
  ui: PhoneQrGeneratorCopy;
};

const zh: PhoneQrGeneratorCopyBundle = {
  ui: {
    generate: "生成电话二维码",
    generating: "正在生成…",
    sample: "载入示例",
    clear: "清空",
    phone: "全局电话号码",
    placeholder: "例如 +44 20 7946 0958",
    hint: "必须以 + 开头；允许空格、连字符、点和圆括号，生成时规范化为 E.164。",
    appearance: "二维码外观",
    errorCorrection: "纠错级别",
    margin: "边距（模块）",
    foreground: "前景色",
    background: "背景色",
    privacy:
      "电话号码和二维码只在当前浏览器处理，不会上传。历史与草稿默认关闭，只有你明确开启后才保存在此浏览器。",
    result: "电话二维码预览",
    empty: "输入全局电话号码并生成二维码，即可预览和导出 SVG 或 PNG。",
    previewAlt: "生成的电话二维码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    normalized: "规范号码",
    bytes: "tel URI UTF-8 字节",
    version: "QR 版本",
    modules: "模块",
    invalidPhone: "请输入以 + 开头、含 8–15 位数字的全局 E.164 号码。",
    invalidMargin: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "前景色必须是六位十六进制颜色。",
    invalidBackground: "背景色必须是六位十六进制颜色，并且不能与前景色相同。",
    tooLarge: "当前 tel URI 超过所选纠错级别的 QR 版本 40 容量。",
    renderFailed: "无法生成电话二维码输出。",
  },
};

const en: PhoneQrGeneratorCopyBundle = {
  ui: {
    generate: "Generate phone QR code",
    generating: "Generating…",
    sample: "Load sample",
    clear: "Clear",
    phone: "Global phone number",
    placeholder: "For example, +44 20 7946 0958",
    hint: "Start with +. Spaces, hyphens, dots, and parentheses are accepted and normalized to E.164.",
    appearance: "QR code appearance",
    errorCorrection: "Error correction level",
    margin: "Margin (modules)",
    foreground: "Foreground color",
    background: "Background color",
    privacy:
      "The phone number and QR code are processed only in this browser and never uploaded. History and drafts are off by default and are stored in this browser only after you explicitly enable them.",
    result: "Phone QR code preview",
    empty:
      "Enter a global phone number, then preview and export the QR code as SVG or PNG.",
    previewAlt: "Generated phone QR code preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    normalized: "Normalized number",
    bytes: "tel URI UTF-8 bytes",
    version: "QR version",
    modules: "modules",
    invalidPhone:
      "Enter a global E.164 number starting with + and containing 8 to 15 digits.",
    invalidMargin: "Margin must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Foreground must be a six-digit hexadecimal color.",
    invalidBackground:
      "Background must be a six-digit hexadecimal color and differ from the foreground.",
    tooLarge:
      "The tel URI exceeds QR version 40 capacity for this error correction level.",
    renderFailed: "Could not generate the phone QR code output.",
  },
};

export const phoneQrGeneratorCopyBundle: LocalizedCopy<PhoneQrGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function phoneQrGeneratorCopyFor(locale: Locale): PhoneQrGeneratorCopy {
  return localizedCopy(locale, phoneQrGeneratorCopyBundle).ui;
}
