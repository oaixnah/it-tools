import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ContactQrGeneratorCopy {
  generate: string;
  generating: string;
  sample: string;
  clear: string;
  identity: string;
  displayName: string;
  displayNamePlaceholder: string;
  familyName: string;
  givenName: string;
  organization: string;
  contact: string;
  phone: string;
  email: string;
  url: string;
  address: string;
  street: string;
  locality: string;
  region: string;
  postalCode: string;
  country: string;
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
  emptyDisplayName: string;
  invalidPhone: string;
  invalidEmail: string;
  invalidUrl: string;
  invalidAddress: string;
  invalidMargin: string;
  invalidForeground: string;
  invalidBackground: string;
  tooLarge: string;
  renderFailed: string;
}

type ContactQrGeneratorCopyBundle = {
  ui: ContactQrGeneratorCopy;
};

const zh: ContactQrGeneratorCopyBundle = {
  ui: {
    generate: "生成联系人二维码",
    generating: "正在生成…",
    sample: "载入示例",
    clear: "清空",
    identity: "姓名与组织",
    displayName: "显示名",
    displayNamePlaceholder: "例如 Ada Lovelace",
    familyName: "姓",
    givenName: "名",
    organization: "组织",
    contact: "联系方式",
    phone: "电话",
    email: "邮箱",
    url: "网站 URL",
    address: "结构化地址",
    street: "街道",
    locality: "城市",
    region: "省 / 州",
    postalCode: "邮编",
    country: "国家 / 地区",
    appearance: "二维码外观",
    errorCorrection: "纠错级别",
    margin: "边距（模块）",
    foreground: "前景色",
    background: "背景色",
    privacy:
      "联系人和二维码只在当前浏览器中处理，不会上传。执行历史和草稿默认关闭，只有你明确开启后才保存在此浏览器。",
    result: "联系人二维码预览",
    empty:
      "填写显示名和可选联系人信息并生成二维码，即可预览和导出 SVG 或 PNG。",
    previewAlt: "生成的联系人二维码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    bytes: "vCard UTF-8 字节",
    version: "QR 版本",
    modules: "模块",
    emptyDisplayName: "请输入显示名。",
    invalidPhone: "电话不能包含控制字符。",
    invalidEmail: "请输入有效的邮箱地址。",
    invalidUrl: "请输入绝对 HTTP(S) URL。",
    invalidAddress: "地址字段必须是文本。",
    invalidMargin: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "前景色必须是六位十六进制颜色。",
    invalidBackground: "背景色必须是六位十六进制颜色，并且不能与前景色相同。",
    tooLarge: "当前 vCard 超过所选纠错级别的 QR 版本 40 容量。",
    renderFailed: "无法生成联系人二维码输出。",
  },
};

const en: ContactQrGeneratorCopyBundle = {
  ui: {
    generate: "Generate contact QR code",
    generating: "Generating…",
    sample: "Load sample",
    clear: "Clear",
    identity: "Name and organization",
    displayName: "Display name",
    displayNamePlaceholder: "For example, Ada Lovelace",
    familyName: "Family name",
    givenName: "Given name",
    organization: "Organization",
    contact: "Contact details",
    phone: "Phone",
    email: "Email",
    url: "Website URL",
    address: "Structured address",
    street: "Street",
    locality: "City",
    region: "State / region",
    postalCode: "Postal code",
    country: "Country / region",
    appearance: "QR code appearance",
    errorCorrection: "Error correction level",
    margin: "Margin (modules)",
    foreground: "Foreground color",
    background: "Background color",
    privacy:
      "The contact and QR code are processed only in this browser and never uploaded. History and drafts are off by default and are stored in this browser only after you explicitly enable them.",
    result: "Contact QR code preview",
    empty:
      "Enter a display name and optional contact details, then generate a QR code to preview and export SVG or PNG.",
    previewAlt: "Generated contact QR code preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    bytes: "vCard UTF-8 bytes",
    version: "QR version",
    modules: "modules",
    emptyDisplayName: "Enter a display name.",
    invalidPhone: "Phone number must not contain control characters.",
    invalidEmail: "Enter a valid email address.",
    invalidUrl: "Enter an absolute HTTP(S) URL.",
    invalidAddress: "Address fields must be text.",
    invalidMargin: "Margin must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Foreground must be a six-digit hexadecimal color.",
    invalidBackground:
      "Background must be a six-digit hexadecimal color and differ from the foreground.",
    tooLarge:
      "The vCard exceeds QR version 40 capacity for this error correction level.",
    renderFailed: "Could not generate the contact QR code output.",
  },
};

export const contactQrGeneratorCopyBundle: LocalizedCopy<ContactQrGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function contactQrGeneratorCopyFor(
  locale: Locale,
): ContactQrGeneratorCopy {
  return localizedCopy(locale, contactQrGeneratorCopyBundle).ui;
}
