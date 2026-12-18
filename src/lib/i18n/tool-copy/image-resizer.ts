import type { FileBatchItemSnapshot } from "@/lib/tools/file-batch/types";
import type {
  ImageOutputFormat,
  ImageResizeMode,
} from "@/lib/tools/image-transformation/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ImageResizerCopy {
  choose: string;
  chooseButton: string;
  replace: string;
  resize: string;
  resizeMany: string;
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
  width: string;
  height: string;
  mode: string;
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
  sourceSize: string;
  outputSize: string;
  outputBytes: string;
  released: string;
  modes: Record<ImageResizeMode, string>;
  formats: Record<ImageOutputFormat, string>;
  statuses: Record<FileBatchItemSnapshot["status"], string>;
}

export interface ImageResizerErrorCopy {
  fileTooLarge: string;
  batchTooLarge: string;
  tooMany: string;
  invalidDimensions: string;
  invalidQuality: string;
  archiveFailed: string;
  cancelled: string;
  timeout: string;
  quality: string;
  outputFormat: string;
  output: string;
  file: string;
  fallback: string;
}

type ImageResizerCopyBundle = {
  ui: ImageResizerCopy;
  errors: ImageResizerErrorCopy;
};

const zh: ImageResizerCopyBundle = {
  ui: {
    choose: "选择图片",
    chooseButton: "选择一张或多张图片",
    replace: "更换所选图片",
    resize: "缩放图片",
    resizeMany: "缩放 {count} 张图片",
    cancelAll: "全部取消",
    cancel: "取消",
    cancelItem: "取消 {name}",
    clear: "清空",
    remove: "移除 {name}",
    download: "下载缩放图片",
    downloadItem: "下载 {name} 的结果",
    release: "释放 {name} 的结果",
    releaseAction: "释放结果",
    downloadAll: "下载 {count} 个成功结果（ZIP）",
    packaging: "正在创建 ZIP…",
    downloaded: "已开始下载",
    inputTitle: "原始图片",
    inputDescription:
      "支持 PNG、JPEG 和 WebP；最多 100 张，单张 25 MiB、总计 100 MiB，一组参数应用于整批。",
    outputTitle: "缩放队列",
    singleResultAlt: "缩放结果",
    outputDescription:
      "并发处理 2 张；失败不会丢弃其他结果，保持源格式时每张图片沿用自己的格式。",
    width: "目标宽度",
    height: "目标高度",
    mode: "缩放模式",
    format: "输出格式",
    quality: "有损质量",
    qualityHint: "1–100；PNG 会忽略此设置。",
    empty: "选择一张图片可使用原有预览流程；选择多张即可批量处理。",
    noResult: "运行缩放后在此查看逐项进度和结果。",
    privacy:
      "图片仅在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设、历史或本地存储。",
    selected: "已选 {count} 张，共 {bytes} 字节",
    concurrency: "并发 {count}",
    queueSummary: "{succeeded} 成功 · {failed} 失败 · {cancelled} 已取消",
    progress: "整体进度",
    sourceSize: "原始尺寸",
    outputSize: "输出尺寸",
    outputBytes: "输出",
    released: "结果已释放",
    modes: {
      contain: "等比适配边界",
      exact: "精确拉伸尺寸",
    },
    formats: {
      source: "保持源格式",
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
    invalidDimensions: "宽度和高度必须为 1–{maximum} 的整数。",
    invalidQuality: "质量必须为 1–100 的整数。",
    archiveFailed: "无法创建批量 ZIP，请释放部分结果后重试。",
    cancelled: "图片缩放已取消。",
    timeout: "图片缩放超过 30 秒安全时限。",
    quality: "有损质量必须为 1–100 的整数。",
    outputFormat: "当前浏览器无法生成所选格式。",
    output: "缩放结果超过 25 MiB。",
    file: "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。",
    fallback: "当前浏览器无法完成图片缩放。",
  },
};

const en: ImageResizerCopyBundle = {
  ui: {
    choose: "Choose image",
    chooseButton: "Choose one or more images",
    replace: "Replace selected images",
    resize: "Resize image",
    resizeMany: "Resize {count} images",
    cancelAll: "Cancel all",
    cancel: "Cancel",
    cancelItem: "Cancel {name}",
    clear: "Clear",
    remove: "Remove {name}",
    download: "Download resized image",
    downloadItem: "Download result for {name}",
    release: "Release result for {name}",
    releaseAction: "Release result",
    downloadAll: "Download {count} successful results (ZIP)",
    packaging: "Creating ZIP…",
    downloaded: "Download started",
    inputTitle: "Source images",
    inputDescription:
      "Supports up to 100 PNG, JPEG, or WebP images, 25 MiB each and 100 MiB total, with one option set applied to the batch.",
    outputTitle: "Resize queue",
    singleResultAlt: "Resized result",
    outputDescription:
      "Processes two images concurrently. Failures do not discard other results, and source format is preserved per image when selected.",
    width: "Target width",
    height: "Target height",
    mode: "Resize mode",
    format: "Output format",
    quality: "Lossy quality",
    qualityHint: "1–100; ignored for PNG.",
    empty:
      "Choose one image for the familiar preview flow, or select multiple images for batch processing.",
    noResult: "Run resizing to see per-item progress and results here.",
    privacy:
      "Images are processed only in cancellable browser Workers. They are never uploaded, logged, or written to drafts, presets, history, or local storage.",
    selected: "{count} selected · {bytes} bytes",
    concurrency: "{count} concurrent",
    queueSummary:
      "{succeeded} succeeded · {failed} failed · {cancelled} cancelled",
    progress: "Overall progress",
    sourceSize: "Source size",
    outputSize: "Output size",
    outputBytes: "Output",
    released: "Result released",
    modes: {
      contain: "Fit within bounds",
      exact: "Stretch to exact size",
    },
    formats: {
      source: "Keep source format",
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
    invalidDimensions: "Width and height must be integers from 1 to {maximum}.",
    invalidQuality: "Quality must be an integer from 1 to 100.",
    archiveFailed:
      "The batch ZIP could not be created. Release some results and try again.",
    cancelled: "Image resizing was cancelled.",
    timeout: "Image resizing exceeded the 30-second safety limit.",
    quality: "Lossy quality must be an integer from 1 to 100.",
    outputFormat: "This browser cannot produce the selected format.",
    output: "The resized result exceeds 25 MiB.",
    file: "Choose a valid PNG, JPEG, or WebP image within resource limits.",
    fallback: "This browser could not complete image resizing.",
  },
};

export const imageResizerCopyBundle: LocalizedCopy<ImageResizerCopyBundle> = {
  zh,
  en,
};

export function imageResizerCopyFor(locale: Locale): ImageResizerCopy {
  return localizedCopy(locale, imageResizerCopyBundle).ui;
}

export function imageResizerErrorCopyFor(
  locale: Locale,
): ImageResizerErrorCopy {
  return localizedCopy(locale, imageResizerCopyBundle).errors;
}
