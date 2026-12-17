import type { WifiAuthentication } from "@/lib/tools/qr-code/wifi-types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface WifiQrGeneratorCopy {
  generate: string;
  generating: string;
  sample: string;
  clear: string;
  ssid: string;
  ssidPlaceholder: string;
  authentication: string;
  authenticationLabels: Record<WifiAuthentication, string>;
  password: string;
  passwordPlaceholder: string;
  hidden: string;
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
  emptySsid: string;
  longSsid: string;
  invalidAuthentication: string;
  emptyPassword: string;
  invalidPassword: string;
  invalidHidden: string;
  invalidMargin: string;
  invalidForeground: string;
  invalidBackground: string;
  tooLarge: string;
  renderFailed: string;
}

type WifiQrGeneratorCopyBundle = {
  ui: WifiQrGeneratorCopy;
};

const zh: WifiQrGeneratorCopyBundle = {
  ui: {
    generate: "生成 Wi‑Fi 二维码",
    generating: "正在生成…",
    sample: "载入示例",
    clear: "清空",
    ssid: "网络名称（SSID）",
    ssidPlaceholder: "输入 Wi‑Fi 网络名称",
    authentication: "网络类型",
    authenticationLabels: {
      nopass: "开放网络（无密码）",
      WPA: "WPA/WPA2 Personal",
      WEP: "WEP",
    },
    password: "Wi‑Fi 密码",
    passwordPlaceholder: "输入网络密码",
    hidden: "隐藏网络",
    errorCorrection: "纠错级别",
    margin: "边距（模块）",
    foreground: "前景色",
    background: "背景色",
    privacy:
      "网络名称、密码和二维码只在当前浏览器内存中处理，不会上传，也不会保存到草稿、预设或执行历史。",
    result: "Wi‑Fi 二维码预览",
    empty: "填写 Wi‑Fi 配置并生成二维码，即可预览和导出 SVG 或 PNG。",
    previewAlt: "生成的 Wi‑Fi 二维码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    bytes: "载荷 UTF-8 字节",
    version: "QR 版本",
    modules: "模块",
    emptySsid: "请输入网络名称。",
    longSsid: "网络名称不能超过 {maximum} 个 UTF-8 字节。",
    invalidAuthentication: "请选择开放网络、WPA/WPA2 Personal 或 WEP。",
    emptyPassword: "请输入受保护网络的密码。",
    invalidPassword: "开放网络不能包含密码。",
    invalidHidden: "隐藏网络设置必须为真或假。",
    invalidMargin: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "前景色必须是六位十六进制颜色。",
    invalidBackground: "背景色必须是六位十六进制颜色，并且不能与前景色相同。",
    tooLarge: "当前 Wi‑Fi 载荷超过所选纠错级别的 QR 版本 40 容量。",
    renderFailed: "无法生成 Wi‑Fi 二维码输出。",
  },
};

const en: WifiQrGeneratorCopyBundle = {
  ui: {
    generate: "Generate Wi-Fi QR code",
    generating: "Generating…",
    sample: "Load sample",
    clear: "Clear",
    ssid: "Network name (SSID)",
    ssidPlaceholder: "Enter the Wi-Fi network name",
    authentication: "Network type",
    authenticationLabels: {
      nopass: "Open network (no password)",
      WPA: "WPA/WPA2 Personal",
      WEP: "WEP",
    },
    password: "Wi-Fi password",
    passwordPlaceholder: "Enter the network password",
    hidden: "Hidden network",
    errorCorrection: "Error correction level",
    margin: "Margin (modules)",
    foreground: "Foreground color",
    background: "Background color",
    privacy:
      "The network name, password, and QR code are processed only in this browser's memory. Nothing is uploaded or saved to drafts, presets, or execution history.",
    result: "Wi-Fi QR code preview",
    empty:
      "Enter the Wi-Fi configuration and generate a QR code to preview and export SVG or PNG.",
    previewAlt: "Generated Wi-Fi QR code preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    bytes: "payload UTF-8 bytes",
    version: "QR version",
    modules: "modules",
    emptySsid: "Enter a network name.",
    longSsid: "Network name must not exceed {maximum} UTF-8 bytes.",
    invalidAuthentication: "Choose an open, WPA/WPA2 Personal, or WEP network.",
    emptyPassword: "Enter the password for the protected network.",
    invalidPassword: "Open networks must not include a password.",
    invalidHidden: "Hidden network must be true or false.",
    invalidMargin: "Margin must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Foreground must be a six-digit hexadecimal color.",
    invalidBackground:
      "Background must be a six-digit hexadecimal color and differ from the foreground.",
    tooLarge:
      "The Wi-Fi payload exceeds QR version 40 capacity for this error correction level.",
    renderFailed: "Could not generate the Wi-Fi QR code output.",
  },
};

export const wifiQrGeneratorCopyBundle: LocalizedCopy<WifiQrGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function wifiQrGeneratorCopyFor(locale: Locale): WifiQrGeneratorCopy {
  return localizedCopy(locale, wifiQrGeneratorCopyBundle).ui;
}
