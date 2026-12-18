import type { FileBatchItemSnapshot } from "@/lib/tools/file-batch/types";
import type { ImageOutputFormat } from "@/lib/tools/image-transformation/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ImageCropRotateCopy {
  choose: string;
  chooseButton: string;
  replace: string;
  run: string;
  runMany: string;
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
  x: string;
  y: string;
  width: string;
  height: string;
  rotation: string;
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
  cropSize: string;
  outputSize: string;
  outputBytes: string;
  released: string;
  formats: Record<ImageOutputFormat, string>;
  statuses: Record<FileBatchItemSnapshot["status"], string>;
}

export interface ImageCropRotateErrorCopy {
  fileTooLarge: string;
  batchTooLarge: string;
  tooMany: string;
  invalidCrop: string;
  invalidQuality: string;
  archiveFailed: string;
  cancelled: string;
  timeout: string;
  bounds: string;
  rotation: string;
  outputFormat: string;
  output: string;
  file: string;
  fallback: string;
}

type ImageCropRotateCopyBundle = {
  ui: ImageCropRotateCopy;
  errors: ImageCropRotateErrorCopy;
};

const zh: ImageCropRotateCopyBundle = {
  ui: {
    choose: "选择图片",
    chooseButton: "选择一张或多张图片",
    replace: "更换所选图片",
    run: "裁剪并旋转",
    runMany: "裁剪并旋转 {count} 张图片",
    cancelAll: "全部取消",
    cancel: "取消",
    cancelItem: "取消 {name}",
    clear: "清空",
    remove: "移除 {name}",
    download: "下载裁剪图片",
    downloadItem: "下载 {name} 的结果",
    release: "释放 {name} 的结果",
    releaseAction: "释放结果",
    downloadAll: "下载 {count} 个成功结果（ZIP）",
    packaging: "正在创建 ZIP…",
    downloaded: "已开始下载",
    inputTitle: "原始图片",
    inputDescription:
      "支持 PNG、JPEG 和 WebP；最多 100 张，单张 25 MiB、总计 100 MiB，同一裁剪框与旋转参数应用于整批。",
    outputTitle: "裁剪队列",
    singleResultAlt: "裁剪结果",
    outputDescription:
      "并发处理 2 张；裁剪框超出某张源图时仅该项失败，其他结果仍可下载。",
    x: "裁剪 X",
    y: "裁剪 Y",
    width: "裁剪宽度",
    height: "裁剪高度",
    rotation: "顺时针旋转",
    format: "输出格式",
    quality: "JPEG / WebP 质量",
    qualityHint: "1–100；PNG 会忽略此设置。",
    empty: "选择一张图片可使用原有预览流程；选择多张即可批量处理。",
    noResult: "运行裁剪后在此查看逐项进度和结果。",
    privacy:
      "图片仅在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设、历史或本地存储。",
    selected: "已选 {count} 张，共 {bytes} 字节",
    concurrency: "并发 {count}",
    queueSummary: "{succeeded} 成功 · {failed} 失败 · {cancelled} 已取消",
    progress: "整体进度",
    sourceSize: "原始尺寸",
    cropSize: "裁剪框",
    outputSize: "输出尺寸",
    outputBytes: "输出",
    released: "结果已释放",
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
    invalidCrop:
      "X、Y 必须为 0–{maximum} 的整数，宽度和高度必须为 1–{maximum} 的整数。",
    invalidQuality: "质量必须为 1–100 的整数。",
    archiveFailed: "无法创建批量 ZIP，请释放部分结果后重试。",
    cancelled: "图片裁剪已取消。",
    timeout: "图片处理超过 30 秒安全时限。",
    bounds: "裁剪坐标和尺寸必须是有效整数，且裁剪框必须完全位于源图片内。",
    rotation: "请选择 0°、90°、180° 或 270°。",
    outputFormat: "当前浏览器无法生成所选格式。",
    output: "裁剪结果超过 25 MiB。",
    file: "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。",
    fallback: "当前浏览器无法完成裁剪和旋转。",
  },
};

const en: ImageCropRotateCopyBundle = {
  ui: {
    choose: "Choose image",
    chooseButton: "Choose one or more images",
    replace: "Replace selected images",
    run: "Crop and rotate",
    runMany: "Crop and rotate {count} images",
    cancelAll: "Cancel all",
    cancel: "Cancel",
    cancelItem: "Cancel {name}",
    clear: "Clear",
    remove: "Remove {name}",
    download: "Download cropped image",
    downloadItem: "Download result for {name}",
    release: "Release result for {name}",
    releaseAction: "Release result",
    downloadAll: "Download {count} successful results (ZIP)",
    packaging: "Creating ZIP…",
    downloaded: "Download started",
    inputTitle: "Source images",
    inputDescription:
      "Supports up to 100 PNG, JPEG, or WebP images, 25 MiB each and 100 MiB total, with one crop and rotation applied to the batch.",
    outputTitle: "Crop queue",
    singleResultAlt: "Cropped result",
    outputDescription:
      "Processes two images concurrently. A crop outside one source image fails only that item, while other results remain downloadable.",
    x: "Crop X",
    y: "Crop Y",
    width: "Crop width",
    height: "Crop height",
    rotation: "Clockwise rotation",
    format: "Output format",
    quality: "JPEG / WebP quality",
    qualityHint: "1–100; ignored for PNG.",
    empty:
      "Choose one image for the familiar preview flow, or select multiple images for batch processing.",
    noResult: "Run cropping to see per-item progress and results here.",
    privacy:
      "Images are processed only in cancellable browser Workers. They are never uploaded, logged, or written to drafts, presets, history, or local storage.",
    selected: "{count} selected · {bytes} bytes",
    concurrency: "{count} concurrent",
    queueSummary:
      "{succeeded} succeeded · {failed} failed · {cancelled} cancelled",
    progress: "Overall progress",
    sourceSize: "Source size",
    cropSize: "Crop",
    outputSize: "Output size",
    outputBytes: "Output",
    released: "Result released",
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
    invalidCrop:
      "X and Y must be integers from 0 to {maximum}; width and height must be integers from 1 to {maximum}.",
    invalidQuality: "Quality must be an integer from 1 to 100.",
    archiveFailed:
      "The batch ZIP could not be created. Release some results and try again.",
    cancelled: "Image cropping was cancelled.",
    timeout: "Image processing exceeded the 30-second safety limit.",
    bounds:
      "Crop coordinates and dimensions must be valid integers, and the crop box must be fully inside the source image.",
    rotation: "Choose 0°, 90°, 180°, or 270°.",
    outputFormat: "This browser cannot produce the selected format.",
    output: "The cropped result exceeds 25 MiB.",
    file: "Choose a valid PNG, JPEG, or WebP image within resource limits.",
    fallback: "This browser could not complete cropping and rotation.",
  },
};

export const imageCropRotateCopyBundle: LocalizedCopy<ImageCropRotateCopyBundle> =
  { zh, en };

export function imageCropRotateCopyFor(locale: Locale): ImageCropRotateCopy {
  return localizedCopy(locale, imageCropRotateCopyBundle).ui;
}

export function imageCropRotateErrorCopyFor(
  locale: Locale,
): ImageCropRotateErrorCopy {
  return localizedCopy(locale, imageCropRotateCopyBundle).errors;
}
