import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface SriIntegrityCopy {
  mode: string;
  generateMode: string;
  verifyMode: string;
  inputType: string;
  text: string;
  file: string;
  batch: string;
  algorithms: string;
  source: string;
  sourcePlaceholder: string;
  chooseFile: string;
  noFile: string;
  metadata: string;
  metadataPlaceholder: string;
  runGenerate: string;
  runVerify: string;
  running: string;
  cancel: string;
  output: string;
  outputPlaceholder: string;
  copy: string;
  download: string;
  privacy: string;
  generated: string;
  matched: string;
  mismatched: string;
  unverifiable: string;
  strongest: string;
  candidates: string;
  ignored: string;
  bytes: string;
  chooseFileError: string;
  fileTooLarge: string;
  fileReadError: string;
}

export interface SriIntegrityBatchCopy {
  choose: string;
  empty: string;
  algorithms: string;
  selectedFiles: string;
  start: string;
  tooFew: string;
  tooMany: string;
  fileTooLarge: string;
  batchTooLarge: string;
  queueFailed: string;
  results: string;
  noResults: string;
  downloadItem: string;
  fileReadError: string;
  localNotice: string;
}

export interface SriIntegrityErrorCopy {
  cancelled: string;
  metadataInvalid: string;
  algorithmsRequired: string;
  inputLimit: string;
  inputInvalid: string;
  timeout: string;
  worker: string;
  crypto: string;
  fallback: string;
}

export interface SriIntegrityBatchErrorCopy {
  missing: string;
  cancelled: string;
  limitExceeded: string;
  fallback: string;
}

type SriIntegrityCopyBundle = {
  ui: SriIntegrityCopy;
  batch: SriIntegrityBatchCopy;
  errors: SriIntegrityErrorCopy;
  batchErrors: SriIntegrityBatchErrorCopy;
};

const zh: SriIntegrityCopyBundle = {
  ui: {
    mode: "模式",
    generateMode: "生成",
    verifyMode: "校验",
    inputType: "输入类型",
    text: "文本",
    file: "文件",
    batch: "批量文件",
    algorithms: "生成算法",
    source: "资源文本（UTF-8）",
    sourcePlaceholder: "输入资源的精确文本；空文本也是有效输入。",
    chooseFile: "选择文件",
    noFile: "尚未选择文件（最大 50 MiB）",
    metadata: "SRI metadata",
    metadataPlaceholder: "例如 sha384-Base64Digest；多个 token 使用空白分隔。",
    runGenerate: "生成 metadata",
    runVerify: "校验 metadata",
    running: "正在计算…",
    cancel: "取消",
    output: "计算出的 SRI metadata",
    outputPlaceholder: "计算结果将在这里显示。",
    copy: "复制",
    download: "下载",
    privacy:
      "文本和文件仅在此浏览器中由 Web Crypto 处理，不会上传或抓取远程 URL。",
    generated: "SRI metadata 已生成",
    matched: "最强算法的 metadata 匹配",
    mismatched: "最强算法的 metadata 不匹配",
    unverifiable: "没有可支持的 SRI 算法，未执行有效校验",
    strongest: "最强算法",
    candidates: "同强度候选",
    ignored: "忽略的未知 token",
    bytes: "输入字节",
    chooseFileError: "请先选择文件。",
    fileTooLarge: "文件不能超过 50 MiB。",
    fileReadError: "无法读取所选文件。",
  },
  batch: {
    choose: "选择 SRI 批量文件",
    empty:
      "选择任意类型文件；单个最大 50 MiB，整批最大 100 MiB。文件只保留在当前页面内存中。",
    algorithms: "算法 {values}",
    selectedFiles: "已选择的 SRI 批量文件",
    start: "批量生成 metadata",
    tooFew: "批量模式至少需要 2 个文件；单个文件请使用“文件”输入类型。",
    tooMany: "每批最多 {maximum} 个文件。",
    fileTooLarge: "每个文件不能超过 50 MiB。",
    batchTooLarge: "批量文件总大小不能超过 100 MiB。",
    queueFailed: "无法创建安全批次，请检查文件名和资源限制。",
    results: "批量 SRI 结果",
    noResults: "开始后可在这里查看逐项进度、部分失败和 SRI metadata。",
    downloadItem: "下载 {name} 的 SRI metadata",
    fileReadError: "无法读取此文件。",
    localNotice:
      "文件和 SRI 结果只保留在当前页面内存中；清单仅在你主动复制或下载时带出。",
  },
  errors: {
    cancelled: "SRI 计算已取消。",
    metadataInvalid: "校验模式需要有效的 SRI metadata。",
    algorithmsRequired: "至少选择一种 SRI 算法。",
    inputLimit: "文本不能超过 5 MiB，文件不能超过 50 MiB。",
    inputInvalid: "输入数据无效。",
    timeout: "SRI 计算超过 30 秒安全时限。",
    worker: "SRI Worker 无法完成计算。",
    crypto: "浏览器 Web Crypto 不可用。",
    fallback: "SRI 计算失败。",
  },
  batchErrors: {
    missing: "SRI 计算失败。",
    cancelled: "SRI 计算已取消。",
    limitExceeded: "文件或执行时间超过安全限制。",
    fallback: "SRI 计算失败。",
  },
};

const en: SriIntegrityCopyBundle = {
  ui: {
    mode: "Mode",
    generateMode: "Generate",
    verifyMode: "Verify",
    inputType: "Input type",
    text: "Text",
    file: "File",
    batch: "File batch",
    algorithms: "Generation algorithms",
    source: "Resource text (UTF-8)",
    sourcePlaceholder:
      "Enter the resource's exact text; empty text is also valid.",
    chooseFile: "Choose file",
    noFile: "No file selected (50 MiB max)",
    metadata: "SRI metadata",
    metadataPlaceholder:
      "For example, sha384-Base64Digest; separate multiple tokens with whitespace.",
    runGenerate: "Generate metadata",
    runVerify: "Verify metadata",
    running: "Calculating…",
    cancel: "Cancel",
    output: "Computed SRI metadata",
    outputPlaceholder: "Computed metadata will appear here.",
    copy: "Copy",
    download: "Download",
    privacy:
      "Text and files are processed only in this browser with Web Crypto; nothing is uploaded and remote URLs are not fetched.",
    generated: "SRI metadata generated",
    matched: "Strongest metadata matches",
    mismatched: "Strongest metadata does not match",
    unverifiable: "No supported SRI algorithm was found; nothing was verified",
    strongest: "Strongest algorithm",
    candidates: "Candidates at this strength",
    ignored: "Ignored unknown tokens",
    bytes: "Input bytes",
    chooseFileError: "Choose a file first.",
    fileTooLarge: "Files must not exceed 50 MiB.",
    fileReadError: "The selected file could not be read.",
  },
  batch: {
    choose: "Choose SRI batch files",
    empty:
      "Choose files of any type, up to 50 MiB each and 100 MiB total. Files stay only in current page memory.",
    algorithms: "Algorithms {values}",
    selectedFiles: "Selected SRI batch files",
    start: "Generate batch metadata",
    tooFew:
      'Batch mode needs at least 2 files. Use the "File" input type for one file.',
    tooMany: "A batch can contain at most {maximum} files.",
    fileTooLarge: "Each file must not exceed 50 MiB.",
    batchTooLarge: "Batch files must not exceed 100 MiB in total.",
    queueFailed:
      "The safe batch could not be created. Check file names and resource limits.",
    results: "Batch SRI results",
    noResults:
      "Start the batch to see per-file progress, partial failures, and SRI metadata.",
    downloadItem: "Download SRI metadata for {name}",
    fileReadError: "The file could not be read.",
    localNotice:
      "Files and SRI results stay only in current page memory; the manifest leaves only when you explicitly copy or download it.",
  },
  errors: {
    cancelled: "SRI calculation was cancelled.",
    metadataInvalid: "Verify mode requires valid SRI metadata.",
    algorithmsRequired: "Select at least one SRI algorithm.",
    inputLimit: "Text must not exceed 5 MiB and files must not exceed 50 MiB.",
    inputInvalid: "The input data is invalid.",
    timeout: "SRI calculation exceeded the 30-second safety limit.",
    worker: "The SRI Worker could not complete the calculation.",
    crypto: "Browser Web Crypto is unavailable.",
    fallback: "SRI calculation failed.",
  },
  batchErrors: {
    missing: "SRI calculation failed.",
    cancelled: "SRI calculation was cancelled.",
    limitExceeded: "The file or processing time exceeds the safety limit.",
    fallback: "SRI calculation failed.",
  },
};

export const sriIntegrityCopyBundle: LocalizedCopy<SriIntegrityCopyBundle> = {
  zh,
  en,
};

export function sriIntegrityCopyFor(locale: Locale): SriIntegrityCopy {
  return localizedCopy(locale, sriIntegrityCopyBundle).ui;
}

export function sriIntegrityBatchCopyFor(
  locale: Locale,
): SriIntegrityBatchCopy {
  return localizedCopy(locale, sriIntegrityCopyBundle).batch;
}

export function sriIntegrityErrorCopyFor(
  locale: Locale,
): SriIntegrityErrorCopy {
  return localizedCopy(locale, sriIntegrityCopyBundle).errors;
}

export function sriIntegrityBatchErrorCopyFor(
  locale: Locale,
): SriIntegrityBatchErrorCopy {
  return localizedCopy(locale, sriIntegrityCopyBundle).batchErrors;
}
