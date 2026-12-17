import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface GeoQrGeneratorCopy {
  generate: string;
  generating: string;
  sample: string;
  clear: string;
  latitude: string;
  longitude: string;
  label: string;
  latitudePlaceholder: string;
  longitudePlaceholder: string;
  labelPlaceholder: string;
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
  invalidLatitude: string;
  invalidLongitude: string;
  invalidLabel: string;
  invalidMargin: string;
  invalidForeground: string;
  invalidBackground: string;
  tooLarge: string;
  renderFailed: string;
}

type GeoQrGeneratorCopyBundle = {
  ui: GeoQrGeneratorCopy;
};

const zh: GeoQrGeneratorCopyBundle = {
  ui: {
    generate: "生成位置二维码",
    generating: "正在生成…",
    sample: "载入示例",
    clear: "清空",
    latitude: "纬度",
    longitude: "经度",
    label: "位置标签（可选）",
    latitudePlaceholder: "例如 31.2304",
    longitudePlaceholder: "例如 121.4737",
    labelPlaceholder: "例如 人民广场",
    hint: "使用十进制坐标，最多六位小数；纬度 -90..90，经度 -180..180。",
    appearance: "二维码外观",
    errorCorrection: "纠错级别",
    margin: "边距（模块）",
    foreground: "前景色",
    background: "背景色",
    privacy:
      "坐标、标签和二维码只在当前浏览器处理，不会上传。历史与草稿默认关闭，只有你明确开启后才保存在此浏览器。",
    result: "位置二维码预览",
    empty: "输入十进制坐标并生成二维码，即可预览和导出 SVG 或 PNG。",
    previewAlt: "生成的位置二维码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    normalized: "规范坐标",
    bytes: "geo URI UTF-8 字节",
    version: "QR 版本",
    modules: "模块",
    invalidLatitude: "请输入 -90 到 90 之间、最多六位小数的纬度。",
    invalidLongitude: "请输入 -180 到 180 之间、最多六位小数的经度。",
    invalidLabel: "位置标签不得包含控制字符，且最多 128 个 UTF-8 字节。",
    invalidMargin: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "前景色必须是六位十六进制颜色。",
    invalidBackground: "背景色必须是六位十六进制颜色，并且不能与前景色相同。",
    tooLarge: "当前 geo URI 超过所选纠错级别的 QR 版本 40 容量。",
    renderFailed: "无法生成位置二维码输出。",
  },
};

const en: GeoQrGeneratorCopyBundle = {
  ui: {
    generate: "Generate geo QR code",
    generating: "Generating…",
    sample: "Load sample",
    clear: "Clear",
    latitude: "Latitude",
    longitude: "Longitude",
    label: "Location label (optional)",
    latitudePlaceholder: "For example, 31.2304",
    longitudePlaceholder: "For example, 121.4737",
    labelPlaceholder: "For example, People's Square",
    hint: "Use decimal coordinates with up to six fractional digits: latitude -90..90 and longitude -180..180.",
    appearance: "QR code appearance",
    errorCorrection: "Error correction level",
    margin: "Margin (modules)",
    foreground: "Foreground color",
    background: "Background color",
    privacy:
      "Coordinates, labels, and QR codes are processed only in this browser and never uploaded. History and drafts are off by default and are stored in this browser only after you explicitly enable them.",
    result: "Geo QR code preview",
    empty:
      "Enter decimal coordinates, then preview and export the QR code as SVG or PNG.",
    previewAlt: "Generated geo QR code preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    normalized: "Normalized coordinates",
    bytes: "geo URI UTF-8 bytes",
    version: "QR version",
    modules: "modules",
    invalidLatitude:
      "Enter a latitude from -90 to 90 with at most six fractional digits.",
    invalidLongitude:
      "Enter a longitude from -180 to 180 with at most six fractional digits.",
    invalidLabel:
      "Location label must not contain control characters and must not exceed 128 UTF-8 bytes.",
    invalidMargin: "Margin must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Foreground must be a six-digit hexadecimal color.",
    invalidBackground:
      "Background must be a six-digit hexadecimal color and differ from the foreground.",
    tooLarge:
      "The geo URI exceeds QR version 40 capacity for this error correction level.",
    renderFailed: "Could not generate the geo QR code output.",
  },
};

export const geoQrGeneratorCopyBundle: LocalizedCopy<GeoQrGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function geoQrGeneratorCopyFor(locale: Locale): GeoQrGeneratorCopy {
  return localizedCopy(locale, geoQrGeneratorCopyBundle).ui;
}
