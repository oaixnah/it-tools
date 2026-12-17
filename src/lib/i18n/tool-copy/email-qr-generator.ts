import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface EmailQrGeneratorCopy {
  generate: string;
  generating: string;
  sample: string;
  clear: string;
  message: string;
  recipient: string;
  recipientPlaceholder: string;
  subject: string;
  body: string;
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
  bytes: string;
  version: string;
  modules: string;
  invalidRecipient: string;
  invalidSubject: string;
  invalidBody: string;
  invalidMargin: string;
  invalidForeground: string;
  invalidBackground: string;
  tooLarge: string;
  renderFailed: string;
}

type EmailQrGeneratorCopyBundle = {
  ui: EmailQrGeneratorCopy;
};

const zh: EmailQrGeneratorCopyBundle = {
  ui: {
    generate: "生成邮件二维码",
    generating: "正在生成…",
    sample: "载入示例",
    clear: "清空",
    message: "邮件内容",
    recipient: "收件人邮箱",
    recipientPlaceholder: "例如 ada@example.com",
    subject: "主题（可选）",
    body: "正文（可选）",
    appearance: "二维码外观",
    errorCorrection: "纠错级别",
    margin: "边距（模块）",
    foreground: "前景色",
    background: "背景色",
    privacy:
      "收件人、主题、正文和二维码只在当前浏览器处理，不会上传。历史与草稿默认关闭，只有你明确开启后才保存在此浏览器。",
    result: "邮件二维码预览",
    empty: "填写单个收件人和可选邮件内容，生成后可预览并导出 SVG 或 PNG。",
    previewAlt: "生成的邮件二维码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    bytes: "mailto URI UTF-8 字节",
    version: "QR 版本",
    modules: "模块",
    invalidRecipient: "请输入单个有效的收件人邮箱。",
    invalidSubject: "主题不能包含控制字符，且最多 256 UTF-8 字节。",
    invalidBody: "正文不能包含控制字符，且最多 2,048 UTF-8 字节。",
    invalidMargin: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "前景色必须是六位十六进制颜色。",
    invalidBackground: "背景色必须是六位十六进制颜色，并且不能与前景色相同。",
    tooLarge: "当前 mailto URI 超过所选纠错级别的 QR 版本 40 容量。",
    renderFailed: "无法生成邮件二维码输出。",
  },
};

const en: EmailQrGeneratorCopyBundle = {
  ui: {
    generate: "Generate email QR code",
    generating: "Generating…",
    sample: "Load sample",
    clear: "Clear",
    message: "Email content",
    recipient: "Recipient email",
    recipientPlaceholder: "For example, ada@example.com",
    subject: "Subject (optional)",
    body: "Body (optional)",
    appearance: "QR code appearance",
    errorCorrection: "Error correction level",
    margin: "Margin (modules)",
    foreground: "Foreground color",
    background: "Background color",
    privacy:
      "The recipient, subject, body, and QR code are processed only in this browser and never uploaded. History and drafts are off by default and are stored in this browser only after you explicitly enable them.",
    result: "Email QR code preview",
    empty:
      "Enter one recipient and optional email content, then preview and export the QR code as SVG or PNG.",
    previewAlt: "Generated email QR code preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    bytes: "mailto URI UTF-8 bytes",
    version: "QR version",
    modules: "modules",
    invalidRecipient: "Enter one valid recipient email address.",
    invalidSubject:
      "Subject cannot contain control characters and is limited to 256 UTF-8 bytes.",
    invalidBody:
      "Body cannot contain control characters and is limited to 2,048 UTF-8 bytes.",
    invalidMargin: "Margin must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Foreground must be a six-digit hexadecimal color.",
    invalidBackground:
      "Background must be a six-digit hexadecimal color and differ from the foreground.",
    tooLarge:
      "The mailto URI exceeds QR version 40 capacity for this error correction level.",
    renderFailed: "Could not generate the email QR code output.",
  },
};

export const emailQrGeneratorCopyBundle: LocalizedCopy<EmailQrGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function emailQrGeneratorCopyFor(locale: Locale): EmailQrGeneratorCopy {
  return localizedCopy(locale, emailQrGeneratorCopyBundle).ui;
}
