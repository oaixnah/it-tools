import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PwaIconPackageGeneratorCopy {
  choose: string;
  replace: string;
  generate: string;
  cancel: string;
  clear: string;
  download: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  background: string;
  backgroundHelp: string;
  outputTitle: string;
  outputDescription: string;
  empty: string;
  noResult: string;
  privacy: string;
  fileTooLarge: string;
  files: string;
  safeZone: string;
  artworkBox: string;
  purposes: {
    any: string;
    maskable: string;
  };
}

export interface PwaIconPackageGeneratorErrorCopy {
  cancelled: string;
  timeout: string;
  backgroundColor: string;
  output: string;
  file: string;
  fallback: string;
}

type PwaIconPackageGeneratorCopyBundle = {
  ui: PwaIconPackageGeneratorCopy;
  errors: PwaIconPackageGeneratorErrorCopy;
};

const zh: PwaIconPackageGeneratorCopyBundle = {
  ui: {
    choose: "选择图片",
    replace: "更换图片",
    generate: "生成 PWA 图标包",
    cancel: "取消",
    clear: "清空",
    download: "下载 PWA 图标 ZIP",
    downloaded: "已开始下载",
    inputTitle: "源应用图标",
    inputDescription:
      "支持 PNG、JPEG 和 WebP；单文件不超过 25 MiB。any 图标等比居中并保留透明边距。",
    background: "Maskable 背景颜色",
    backgroundHelp: "必须为六位不透明 HEX；背景填满画布。",
    outputTitle: "PWA 图标包",
    outputDescription:
      "固定 ZIP 对应 Manifest 生成器的 192/512 any 与 512 maskable 路径。",
    empty: "选择图片后生成 PWA 图标包。",
    noResult: "生成后在这里预览 maskable 图标和文件清单。",
    privacy:
      "图片只在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设、历史或工作区。",
    fileTooLarge: "图片不能超过 25 MiB。",
    files: "包内文件",
    safeZone: "80% 中心安全圆",
    artworkBox: "图形边界",
    purposes: {
      any: "any 用途",
      maskable: "maskable 用途",
    },
  },
  errors: {
    cancelled: "PWA 图标生成已取消。",
    timeout: "PWA 图标生成超过 30 秒安全时限。",
    backgroundColor: "Maskable 背景必须是六位不透明 HEX 颜色。",
    output: "PWA 图标 ZIP 超过 32 MiB 输出上限。",
    file: "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。",
    fallback: "当前浏览器无法生成 PWA 图标包。",
  },
};

const en: PwaIconPackageGeneratorCopyBundle = {
  ui: {
    choose: "Choose image",
    replace: "Replace image",
    generate: "Generate PWA icon package",
    cancel: "Cancel",
    clear: "Clear",
    download: "Download PWA icon ZIP",
    downloaded: "Download started",
    inputTitle: "Source app icon",
    inputDescription:
      "Supports PNG, JPEG, and WebP files up to 25 MiB. Any-purpose icons are centered proportionally with transparent padding.",
    background: "Maskable background color",
    backgroundHelp: "Use an opaque six-digit HEX color; it fills the canvas.",
    outputTitle: "PWA icon package",
    outputDescription:
      "The fixed ZIP matches the Manifest Generator's 192/512 any and 512 maskable paths.",
    empty: "Choose an image to generate the PWA icon package.",
    noResult: "Generate to preview the maskable icon and file list here.",
    privacy:
      "The image is processed only in a cancellable browser Worker. It is never uploaded, logged, or written to drafts, presets, history, or the workspace.",
    fileTooLarge: "The image must not exceed 25 MiB.",
    files: "Package files",
    safeZone: "80% centered safe circle",
    artworkBox: "Artwork box",
    purposes: {
      any: "any purpose",
      maskable: "maskable purpose",
    },
  },
  errors: {
    cancelled: "PWA icon generation was cancelled.",
    timeout: "PWA icon generation exceeded the 30-second safety limit.",
    backgroundColor:
      "Maskable background must be an opaque six-digit HEX color.",
    output: "The PWA icon ZIP exceeds the 32 MiB output limit.",
    file: "Choose a valid PNG, JPEG, or WebP image within the resource limits.",
    fallback: "This browser cannot generate the PWA icon package.",
  },
};

export const pwaIconPackageGeneratorCopyBundle: LocalizedCopy<PwaIconPackageGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function pwaIconPackageGeneratorCopyFor(
  locale: Locale,
): PwaIconPackageGeneratorCopy {
  return localizedCopy(locale, pwaIconPackageGeneratorCopyBundle).ui;
}

export function pwaIconPackageGeneratorErrorCopyFor(
  locale: Locale,
): PwaIconPackageGeneratorErrorCopy {
  return localizedCopy(locale, pwaIconPackageGeneratorCopyBundle).errors;
}
