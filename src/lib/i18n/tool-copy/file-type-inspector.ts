import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type {
  FileTypeConsistency,
  FileTypeDiagnosticCode,
} from "@/lib/tools/file-inspection/types";

export interface FileTypeInspectorCopy {
  inputType: string;
  singleFile: string;
  batchFiles: string;
  choose: string;
  selected: string;
  inspect: string;
  cancel: string;
  clear: string;
  copy: string;
  download: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  privacy: string;
  empty: string;
  resultTitle: string;
  resultDescription: string;
  fileSize: string;
  extension: string;
  mime: string;
  magic: string;
  confidence: string;
  inspected: string;
  diagnostics: string;
  none: string;
  unknown: string;
  recognized: string;
  unrecognized: string;
}

export interface FileTypeBatchCopy {
  choose: string;
  inputTitle: string;
  inputDescription: string;
  empty: string;
  selectedFiles: string;
  start: string;
  tooFew: string;
  tooMany: string;
  fileTooLarge: string;
  batchTooLarge: string;
  queueFailed: string;
  resultTitle: string;
  resultDescription: string;
  noResults: string;
  conflicts: string;
  unknown: string;
  diagnostics: string;
  downloadItem: string;
  copyManifest: string;
  downloadManifest: string;
  privacy: string;
}

export type FileTypeConsistencyCopy = Record<FileTypeConsistency, string>;

export type FileTypeInspectorDiagnosticCopy = Record<
  FileTypeDiagnosticCode,
  string
>;

export interface FileTypeInspectorErrorCopy {
  cancelled: string;
  timeout: string;
  worker: string;
  file: string;
  fallback: string;
}

export interface FileTypeBatchErrorCopy {
  missing: string;
  cancelled: string;
  limitExceeded: string;
  file: string;
  fallback: string;
}

type FileTypeInspectorCopyBundle = {
  ui: FileTypeInspectorCopy;
  batch: FileTypeBatchCopy;
  consistency: FileTypeConsistencyCopy;
  diagnostics: FileTypeInspectorDiagnosticCopy;
  errors: FileTypeInspectorErrorCopy;
  batchErrors: FileTypeBatchErrorCopy;
};

const zh: FileTypeInspectorCopyBundle = {
  ui: {
    inputType: "输入类型",
    singleFile: "单文件",
    batchFiles: "批量文件",
    choose: "选择文件",
    selected: "已选择文件",
    inspect: "检查文件类型",
    cancel: "取消",
    clear: "清空",
    copy: "复制 JSON 报告",
    download: "下载 JSON",
    downloaded: "已开始下载",
    inputTitle: "本地文件",
    inputDescription: "选择一个文件；只读取最多 64 KiB 文件头。",
    privacy:
      "文件可从兼容工具在当前应用内存中接收；文件名、原始字节、预览和报告不上传、不记录、不持久化。",
    empty: "选择文件后开始检查。",
    resultTitle: "文件类型报告",
    resultDescription:
      "Magic Number 是主要证据；扩展名和浏览器 MIME 仅用于比较。",
    fileSize: "文件大小",
    extension: "扩展名声明",
    mime: "浏览器 MIME 声明",
    magic: "Magic Number",
    confidence: "置信度",
    inspected: "已检查字节",
    diagnostics: "诊断",
    none: "无",
    unknown: "未知",
    recognized: "已识别",
    unrecognized: "未识别",
  },
  batch: {
    choose: "选择文件类型批次",
    inputTitle: "本地文件批次",
    inputDescription:
      "每个文件只读取最多 64 KiB 文件头；单项和整批均受 100 MiB 预算限制。",
    empty: "选择 2–100 个任意类型文件；文件只保留在当前页面内存中。",
    selectedFiles: "已选择的文件类型批次",
    start: "批量检查文件类型",
    tooFew: "批量模式至少需要 2 个文件；单个文件请使用“单文件”输入类型。",
    tooMany: "每批最多 {maximum} 个文件。",
    fileTooLarge: "每个批次文件不能超过 100 MiB。",
    batchTooLarge: "批量文件总大小不能超过 100 MiB。",
    queueFailed: "无法创建安全批次，请检查文件名和资源限制。",
    resultTitle: "批量文件类型报告",
    resultDescription:
      "Magic Number 是主要证据；扩展名和浏览器 MIME 仅用于比较。",
    noResults: "开始后可在这里查看逐项进度、声明冲突和检查报告。",
    conflicts: "声明冲突 {count}",
    unknown: "未知类型",
    diagnostics: "诊断",
    downloadItem: "下载 {name} 的 JSON 报告",
    copyManifest: "复制总清单",
    downloadManifest: "下载总清单",
    privacy:
      "文件名、原始字节和检查报告不上传、不记录、不持久化；总清单仅在你主动复制或下载时带出。",
  },
  consistency: {
    matched: "声明一致",
    conflict: "声明冲突",
    "magic-only": "仅 Magic 可识别",
    unverified: "声明未经验证",
    ambiguous: "Magic 结果不唯一",
    unknown: "未知类型",
  },
  diagnostics: {
    EMPTY_FILE: "文件为空，没有可检查的内容。",
    TRUNCATED_SIGNATURE: "文件头看起来像已知签名，但数据不足。",
    UNKNOWN_SIGNATURE: "文件头没有匹配首版签名表。",
    AMBIGUOUS_MAGIC: "文件头同时匹配多个不同格式。",
    UNRECOGNIZED_EXTENSION: "扩展名不在首版映射表中。",
    UNRECOGNIZED_MIME: "浏览器 MIME 不在首版映射表中。",
    CLAIM_CONFLICT: "扩展名或浏览器 MIME 与 Magic Number 不一致。",
  },
  errors: {
    cancelled: "文件检查已取消。",
    timeout: "文件检查超过 30 秒安全时限。",
    worker: "文件检查组件不可用；请先联网打开并使用一次此工具。",
    file: "无法读取所选文件。",
    fallback: "无法检查该文件。",
  },
  batchErrors: {
    missing: "文件检查失败。",
    cancelled: "文件检查已取消。",
    limitExceeded: "文件或执行时间超过安全限制。",
    file: "无法读取所选文件。",
    fallback: "文件检查失败。",
  },
};

const en: FileTypeInspectorCopyBundle = {
  ui: {
    inputType: "Input type",
    singleFile: "Single file",
    batchFiles: "File batch",
    choose: "Choose file",
    selected: "Selected file",
    inspect: "Inspect file type",
    cancel: "Cancel",
    clear: "Clear",
    copy: "Copy JSON report",
    download: "Download JSON",
    downloaded: "Download started",
    inputTitle: "Local file",
    inputDescription:
      "Choose one file; only up to 64 KiB of its header is read.",
    privacy:
      "A file can arrive from a compatible tool through current app memory. Its name, raw bytes, preview, and report are never uploaded, logged, or persisted.",
    empty: "Choose a file to begin.",
    resultTitle: "File type report",
    resultDescription:
      "Magic Number is the primary evidence; extension and browser MIME are compared only.",
    fileSize: "File size",
    extension: "Extension claim",
    mime: "Browser MIME claim",
    magic: "Magic Number",
    confidence: "Confidence",
    inspected: "Inspected bytes",
    diagnostics: "Diagnostics",
    none: "None",
    unknown: "Unknown",
    recognized: "Recognized",
    unrecognized: "Unrecognized",
  },
  batch: {
    choose: "Choose file type batch",
    inputTitle: "Local file batch",
    inputDescription:
      "Only up to 64 KiB of each file header is read; both each item and the batch are bounded by a 100 MiB budget.",
    empty:
      "Choose 2–100 files of any type. Files stay only in current page memory.",
    selectedFiles: "Selected file type batch",
    start: "Inspect file type batch",
    tooFew:
      'Batch mode needs at least 2 files. Use the "Single file" input type for one file.',
    tooMany: "A batch can contain at most {maximum} files.",
    fileTooLarge: "Each batch file must not exceed 100 MiB.",
    batchTooLarge: "Batch files must not exceed 100 MiB in total.",
    queueFailed:
      "The safe batch could not be created. Check file names and resource limits.",
    resultTitle: "Batch file type report",
    resultDescription:
      "Magic Number is the primary evidence; extension and browser MIME are compared only.",
    noResults:
      "Start the batch to see per-file progress, claim conflicts, and reports.",
    conflicts: "{count} claim conflict{suffix}",
    unknown: "Unknown type",
    diagnostics: "diagnostics",
    downloadItem: "Download JSON report for {name}",
    copyManifest: "Copy manifest",
    downloadManifest: "Download manifest",
    privacy:
      "File names, raw bytes, and reports are never uploaded, logged, or persisted; the manifest leaves only when you explicitly copy or download it.",
  },
  consistency: {
    matched: "Claims match",
    conflict: "Claims conflict",
    "magic-only": "Magic only",
    unverified: "Claims unverified",
    ambiguous: "Ambiguous magic",
    unknown: "Unknown type",
  },
  diagnostics: {
    EMPTY_FILE: "The file is empty and has no content to inspect.",
    TRUNCATED_SIGNATURE:
      "The header resembles a known signature but is incomplete.",
    UNKNOWN_SIGNATURE:
      "The header does not match this version's signature table.",
    AMBIGUOUS_MAGIC: "The header matches more than one distinct format.",
    UNRECOGNIZED_EXTENSION:
      "The extension is not in this version's mapping table.",
    UNRECOGNIZED_MIME:
      "The browser MIME is not in this version's mapping table.",
    CLAIM_CONFLICT:
      "The extension or browser MIME conflicts with Magic Number.",
  },
  errors: {
    cancelled: "File inspection was cancelled.",
    timeout: "File inspection exceeded the 30-second safety limit.",
    worker:
      "The file inspection component is unavailable. Connect to the internet and open this tool once first.",
    file: "The selected file could not be read.",
    fallback: "Could not inspect the file.",
  },
  batchErrors: {
    missing: "File inspection failed.",
    cancelled: "File inspection was cancelled.",
    limitExceeded: "The file or its execution time exceeded the safety limit.",
    file: "The selected file could not be read.",
    fallback: "File inspection failed.",
  },
};

export const fileTypeInspectorCopyBundle: LocalizedCopy<FileTypeInspectorCopyBundle> =
  {
    zh,
    en,
  };

export function fileTypeInspectorCopyFor(
  locale: Locale,
): FileTypeInspectorCopy {
  return localizedCopy(locale, fileTypeInspectorCopyBundle).ui;
}

export function fileTypeBatchCopyFor(locale: Locale): FileTypeBatchCopy {
  return localizedCopy(locale, fileTypeInspectorCopyBundle).batch;
}

export function fileTypeConsistencyCopyFor(
  locale: Locale,
): FileTypeConsistencyCopy {
  return localizedCopy(locale, fileTypeInspectorCopyBundle).consistency;
}

export function fileTypeInspectorDiagnosticCopyFor(
  locale: Locale,
): FileTypeInspectorDiagnosticCopy {
  return localizedCopy(locale, fileTypeInspectorCopyBundle).diagnostics;
}

export function fileTypeInspectorErrorCopyFor(
  locale: Locale,
): FileTypeInspectorErrorCopy {
  return localizedCopy(locale, fileTypeInspectorCopyBundle).errors;
}

export function fileTypeBatchErrorCopyFor(
  locale: Locale,
): FileTypeBatchErrorCopy {
  return localizedCopy(locale, fileTypeInspectorCopyBundle).batchErrors;
}
