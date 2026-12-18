import type { FileBatchItemSnapshot } from "@/lib/tools/file-batch/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ImageCompressorCopy {
  choose: string;
  chooseButton: string;
  replace: string;
  compress: string;
  compressMany: string;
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
  quality: string;
  qualityHint: string;
  empty: string;
  noResult: string;
  privacy: string;
  selected: string;
  concurrency: string;
  queueSummary: string;
  progress: string;
  inputBytes: string;
  outputBytes: string;
  saved: string;
  increased: string;
  unchanged: string;
  released: string;
  statuses: Record<FileBatchItemSnapshot["status"], string>;
}

export interface ImageCompressorErrorCopy {
  fileTooLarge: string;
  batchTooLarge: string;
  tooMany: string;
  invalidQuality: string;
  archiveFailed: string;
  cancelled: string;
  timeout: string;
  output: string;
  file: string;
  fallback: string;
}

type ImageCompressorCopyBundle = {
  ui: ImageCompressorCopy;
  errors: ImageCompressorErrorCopy;
};

const zh: ImageCompressorCopyBundle = {
  ui: {
    choose: "选择图片",
    chooseButton: "选择一张或多张图片",
    replace: "更换所选图片",
    compress: "压缩图片",
    compressMany: "压缩 {count} 张图片",
    cancelAll: "全部取消",
    cancel: "取消",
    cancelItem: "取消 {name}",
    clear: "清空",
    remove: "移除 {name}",
    download: "下载压缩图片",
    downloadItem: "下载 {name} 的结果",
    release: "释放 {name} 的结果",
    releaseAction: "释放结果",
    downloadAll: "下载 {count} 个成功结果（ZIP）",
    packaging: "正在创建 ZIP…",
    downloaded: "已开始下载",
    inputTitle: "原始图片",
    inputDescription:
      "支持 PNG、JPEG 和 WebP；最多 100 张，单张 25 MiB、总计 100 MiB，保持各自尺寸与格式。",
    outputTitle: "压缩队列",
    singleResultAlt: "压缩结果",
    outputDescription:
      "并发处理 2 张；失败不会丢弃其他结果。PNG 无损重新编码不保证体积变小。",
    quality: "JPEG / WebP 质量",
    qualityHint: "1–100；PNG 会忽略此设置。",
    empty: "选择一张图片可使用原有预览流程；选择多张即可批量处理。",
    noResult: "运行压缩后在此查看逐项进度和结果。",
    privacy:
      "图片仅在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设、历史或本地存储。",
    selected: "已选 {count} 张，共 {bytes} 字节",
    concurrency: "并发 {count}",
    queueSummary: "{succeeded} 成功 · {failed} 失败 · {cancelled} 已取消",
    progress: "整体进度",
    inputBytes: "输入",
    outputBytes: "输出",
    saved: "减少",
    increased: "增加",
    unchanged: "大小未变",
    released: "结果已释放",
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
    cancelled: "图片压缩已取消。",
    timeout: "图片压缩超过 30 秒安全时限。",
    output: "浏览器无法保留源格式，或结果超过资源上限。",
    file: "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。",
    fallback: "当前浏览器无法完成图片压缩。",
  },
};

const en: ImageCompressorCopyBundle = {
  ui: {
    choose: "Choose image",
    chooseButton: "Choose one or more images",
    replace: "Replace selected images",
    compress: "Compress image",
    compressMany: "Compress {count} images",
    cancelAll: "Cancel all",
    cancel: "Cancel",
    cancelItem: "Cancel {name}",
    clear: "Clear",
    remove: "Remove {name}",
    download: "Download compressed image",
    downloadItem: "Download result for {name}",
    release: "Release result for {name}",
    releaseAction: "Release result",
    downloadAll: "Download {count} successful results (ZIP)",
    packaging: "Creating ZIP…",
    downloaded: "Download started",
    inputTitle: "Source images",
    inputDescription:
      "Supports up to 100 PNG, JPEG, or WebP images, 25 MiB each and 100 MiB total, while preserving each image's dimensions and format.",
    outputTitle: "Compression queue",
    singleResultAlt: "Compressed result",
    outputDescription:
      "Processes two images concurrently. Failures do not discard other results, and lossless PNG re-encoding is not guaranteed to reduce size.",
    quality: "JPEG / WebP quality",
    qualityHint: "1–100; ignored for PNG.",
    empty:
      "Choose one image for the familiar preview flow, or select multiple images for batch processing.",
    noResult: "Run compression to see per-item progress and results here.",
    privacy:
      "Images are processed only in cancellable browser Workers. They are never uploaded, logged, or written to drafts, presets, history, or local storage.",
    selected: "{count} selected · {bytes} bytes",
    concurrency: "{count} concurrent",
    queueSummary:
      "{succeeded} succeeded · {failed} failed · {cancelled} cancelled",
    progress: "Overall progress",
    inputBytes: "Input",
    outputBytes: "Output",
    saved: "Reduced",
    increased: "Increased",
    unchanged: "Size unchanged",
    released: "Result released",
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
    cancelled: "Image compression was cancelled.",
    timeout: "Image compression exceeded the 30-second safety limit.",
    output:
      "The browser could not preserve the source format, or the result exceeded resource limits.",
    file: "Choose a valid PNG, JPEG, or WebP image within resource limits.",
    fallback: "This browser could not complete image compression.",
  },
};

export const imageCompressorCopyBundle: LocalizedCopy<ImageCompressorCopyBundle> =
  { zh, en };

export function imageCompressorCopyFor(locale: Locale): ImageCompressorCopy {
  return localizedCopy(locale, imageCompressorCopyBundle).ui;
}

export function imageCompressorErrorCopyFor(
  locale: Locale,
): ImageCompressorErrorCopy {
  return localizedCopy(locale, imageCompressorCopyBundle).errors;
}
