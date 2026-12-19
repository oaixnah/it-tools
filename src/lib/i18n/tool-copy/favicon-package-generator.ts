import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface FaviconPackageGeneratorCopy {
  choose: string;
  replace: string;
  generate: string;
  cancel: string;
  clear: string;
  download: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  outputTitle: string;
  outputDescription: string;
  empty: string;
  noResult: string;
  privacy: string;
  fileTooLarge: string;
  files: string;
  icoSizes: string;
}

export interface FaviconPackageGeneratorErrorCopy {
  cancelled: string;
  timeout: string;
  output: string;
  file: string;
  fallback: string;
}

type FaviconPackageGeneratorCopyBundle = {
  ui: FaviconPackageGeneratorCopy;
  errors: FaviconPackageGeneratorErrorCopy;
};

const zh: FaviconPackageGeneratorCopyBundle = {
  ui: {
    choose: "选择图片",
    replace: "更换图片",
    generate: "生成 Favicon 包",
    cancel: "取消",
    clear: "清空",
    download: "下载 Favicon ZIP",
    downloaded: "已开始下载",
    inputTitle: "源图标",
    inputDescription:
      "支持 PNG、JPEG 和 WebP；单文件不超过 25 MiB。非正方形图片会等比居中并保留透明边距。",
    outputTitle: "Favicon 包",
    outputDescription:
      "固定 ZIP 包含多尺寸 PNG 压缩 ICO、16/32 PNG 和 180 Apple Touch 图标。",
    empty: "选择图片后生成图标包。",
    noResult: "生成后在这里预览 180px 图标和文件清单。",
    privacy:
      "图片只在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设、历史或工作区。",
    fileTooLarge: "图片不能超过 25 MiB。",
    files: "包内文件",
    icoSizes: "包含 16、32、48px",
  },
  errors: {
    cancelled: "Favicon 生成已取消。",
    timeout: "Favicon 生成超过 30 秒安全时限。",
    output: "Favicon ZIP 超过 32 MiB 输出上限。",
    file: "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。",
    fallback: "当前浏览器无法生成 Favicon 包。",
  },
};

const en: FaviconPackageGeneratorCopyBundle = {
  ui: {
    choose: "Choose image",
    replace: "Replace image",
    generate: "Generate favicon package",
    cancel: "Cancel",
    clear: "Clear",
    download: "Download favicon ZIP",
    downloaded: "Download started",
    inputTitle: "Source icon",
    inputDescription:
      "Supports PNG, JPEG, and WebP files up to 25 MiB. Non-square images are centered proportionally with transparent padding.",
    outputTitle: "Favicon package",
    outputDescription:
      "The fixed ZIP contains a PNG-compressed multi-size ICO, 16/32 PNGs, and a 180px Apple Touch icon.",
    empty: "Choose an image to generate the icon package.",
    noResult: "Generate to preview the 180px icon and file list here.",
    privacy:
      "The image is processed only in a cancellable browser Worker. It is never uploaded, logged, or written to drafts, presets, history, or the workspace.",
    fileTooLarge: "The image must not exceed 25 MiB.",
    files: "Package files",
    icoSizes: "Contains 16, 32, and 48px",
  },
  errors: {
    cancelled: "Favicon generation was cancelled.",
    timeout: "Favicon generation exceeded the 30-second safety limit.",
    output: "The Favicon ZIP exceeds the 32 MiB output limit.",
    file: "Choose a valid PNG, JPEG, or WebP image within the resource limits.",
    fallback: "This browser cannot generate the favicon package.",
  },
};

export const faviconPackageGeneratorCopyBundle: LocalizedCopy<FaviconPackageGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function faviconPackageGeneratorCopyFor(
  locale: Locale,
): FaviconPackageGeneratorCopy {
  return localizedCopy(locale, faviconPackageGeneratorCopyBundle).ui;
}

export function faviconPackageGeneratorErrorCopyFor(
  locale: Locale,
): FaviconPackageGeneratorErrorCopy {
  return localizedCopy(locale, faviconPackageGeneratorCopyBundle).errors;
}
