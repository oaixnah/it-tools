import type { FileBatchItemSnapshot } from "@/lib/tools/file-batch/types";
import type { ImageConversionFormat } from "@/lib/tools/image-transformation/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ImageFormatConverterCopy {
  choose: string;
  chooseButton: string;
  replace: string;
  convert: string;
  convertMany: string;
  cancelAll: string;
  cancel: string;
  cancelItem: string;
  clear: string;
  remove: string;
  download: string;
  downloadItem: string;
  release: string;
  releaseAction: string;
  downloadAll: string;
  packaging: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  outputTitle: string;
  singleResultAlt: string;
  outputDescription: string;
  format: string;
  quality: string;
  qualityHint: string;
  empty: string;
  noResult: string;
  privacy: string;
  selected: string;
  concurrency: string;
  queueSummary: string;
  progress: string;
  outputBytes: string;
  released: string;
  formats: Record<ImageConversionFormat, string>;
  statuses: Record<FileBatchItemSnapshot["status"], string>;
}

export interface ImageFormatConverterErrorCopy {
  fileTooLarge: string;
  batchTooLarge: string;
  tooMany: string;
  invalidQuality: string;
  archiveFailed: string;
  timeout: string;
  outputFormat: string;
  output: string;
  file: string;
  fallback: string;
}

type ImageFormatConverterCopyBundle = {
  ui: ImageFormatConverterCopy;
  errors: ImageFormatConverterErrorCopy;
};

const zh: ImageFormatConverterCopyBundle = {
  ui: {
    choose: "选择图片",
    chooseButton: "选择一张或多张图片",
    replace: "更换所选图片",
    convert: "转换图片",
    convertMany: "转换 {count} 张图片",
    cancelAll: "全部取消",
    cancel: "取消",
    cancelItem: "取消 {name}",
    clear: "清空",
    remove: "移除 {name}",
    download: "下载转换图片",
    downloadItem: "下载 {name} 的结果",
    release: "释放 {name} 的结果",
    releaseAction: "释放结果",
    downloadAll: "下载 {count} 个成功结果（ZIP）",
    packaging: "正在创建 ZIP…",
    downloaded: "已开始下载",
    inputTitle: "原始图片",
    inputDescription:
      "支持 PNG、JPEG 和 WebP；最多 100 张，单张 25 MiB、总计 100 MiB，一种目标格式应用于整批。",
    outputTitle: "转换队列",
    singleResultAlt: "转换结果",
    outputDescription:
      "并发处理 2 张；源格式等于目标格式的条目会单独失败，其余结果仍可下载。透明内容转 JPEG 时使用白底。",
    format: "输出格式",
    quality: "JPEG / WebP 质量",
    qualityHint: "1–100；PNG 会忽略此设置。",
    empty: "选择一张图片可使用原有预览流程；选择多张即可批量处理。",
    noResult: "运行转换后在此查看逐项进度和结果。",
    privacy:
      "图片仅在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设、历史或本地存储。",
    selected: "已选 {count} 张，共 {bytes} 字节",
    concurrency: "并发 {count}",
    queueSummary: "{succeeded} 成功 · {failed} 失败 · {cancelled} 已取消",
    progress: "整体进度",
    outputBytes: "输出",
    released: "结果已释放",
    formats: {
      png: "PNG",
      jpeg: "JPEG",
      webp: "WebP",
    },
    statuses: {
      queued: "排队中",
      running: "处理中",
      succeeded: "成功",
      failed: "失败",
      cancelled: "已取消",
    },
  },
  errors: {
    fileTooLarge: "每张图片不能超过 25 MiB。",
    batchTooLarge: "所选图片总计不能超过 100 MiB。",
    tooMany: "一次最多选择 100 张图片。",
    invalidQuality: "质量必须为 1–100 的整数。",
    archiveFailed: "无法创建批量 ZIP，请释放部分结果后重试。",
    timeout: "图片转换超过 30 秒安全时限。",
    outputFormat: "请选择与检测到的源格式不同、且浏览器支持的输出格式。",
    output: "转换结果超过 25 MiB。",
    file: "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。",
    fallback: "当前浏览器无法完成图片转换。",
  },
};

const en: ImageFormatConverterCopyBundle = {
  ui: {
    choose: "Choose image",
    chooseButton: "Choose one or more images",
    replace: "Replace selected images",
    convert: "Convert image",
    convertMany: "Convert {count} images",
    cancelAll: "Cancel all",
    cancel: "Cancel",
    cancelItem: "Cancel {name}",
    clear: "Clear",
    remove: "Remove {name}",
    download: "Download converted image",
    downloadItem: "Download result for {name}",
    release: "Release result for {name}",
    releaseAction: "Release result",
    downloadAll: "Download {count} successful results (ZIP)",
    packaging: "Creating ZIP…",
    downloaded: "Download started",
    inputTitle: "Source images",
    inputDescription:
      "Supports up to 100 PNG, JPEG, or WebP images, 25 MiB each and 100 MiB total, with one target format applied to the batch.",
    outputTitle: "Conversion queue",
    singleResultAlt: "Converted result",
    outputDescription:
      "Processes two images concurrently. Items already in the target format fail individually while other results remain available. Transparency is composited over white for JPEG.",
    format: "Output format",
    quality: "JPEG / WebP quality",
    qualityHint: "1–100; ignored for PNG.",
    empty:
      "Choose one image for the familiar preview flow, or select multiple images for batch processing.",
    noResult: "Run conversion to see per-item progress and results here.",
    privacy:
      "Images are processed only in cancellable browser Workers. They are never uploaded, logged, or written to drafts, presets, history, or local storage.",
    selected: "{count} selected · {bytes} bytes",
    concurrency: "{count} concurrent",
    queueSummary:
      "{succeeded} succeeded · {failed} failed · {cancelled} cancelled",
    progress: "Overall progress",
    outputBytes: "Output",
    released: "Result released",
    formats: {
      png: "PNG",
      jpeg: "JPEG",
      webp: "WebP",
    },
    statuses: {
      queued: "Queued",
      running: "Running",
      succeeded: "Succeeded",
      failed: "Failed",
      cancelled: "Cancelled",
    },
  },
  errors: {
    fileTooLarge: "Each image must not exceed 25 MiB.",
    batchTooLarge: "Selected images must not exceed 100 MiB in total.",
    tooMany: "Select at most 100 images.",
    invalidQuality: "Quality must be an integer from 1 to 100.",
    archiveFailed:
      "The batch ZIP could not be created. Release some results and try again.",
    timeout: "Image conversion exceeded the 30-second safety limit.",
    outputFormat:
      "Choose an output format that differs from the detected source format and is supported by this browser.",
    output: "The converted result exceeds 25 MiB.",
    file: "Choose a valid PNG, JPEG, or WebP image within resource limits.",
    fallback: "This browser could not complete image conversion.",
  },
};

export const imageFormatConverterCopyBundle: LocalizedCopy<ImageFormatConverterCopyBundle> =
  { zh, en };

export function imageFormatConverterCopyFor(
  locale: Locale,
): ImageFormatConverterCopy {
  return localizedCopy(locale, imageFormatConverterCopyBundle).ui;
}

export function imageFormatConverterErrorCopyFor(
  locale: Locale,
): ImageFormatConverterErrorCopy {
  return localizedCopy(locale, imageFormatConverterCopyBundle).errors;
}
