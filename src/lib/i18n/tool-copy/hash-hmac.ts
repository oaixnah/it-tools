import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface HashHmacCopy {
  mode: string;
  modes: {
    hash: string;
    hmac: string;
  };
  algorithm: string;
  inputType: string;
  inputTypes: {
    text: string;
    file: string;
    batch: string;
  };
  outputEncoding: string;
  keyEncoding: string;
  key: string;
  keyPlaceholder: string;
  source: string;
  sourcePlaceholder: string;
  chooseFile: string;
  noFile: string;
  expected: string;
  expectedPlaceholder: string;
  calculate: string;
  calculating: string;
  cancel: string;
  output: string;
  outputPlaceholder: string;
  copy: string;
  download: string;
  localNotice: string;
  compatibilityWarning: string;
  corruptionWarning: string;
  onDemandNotice: string;
  matched: string;
  mismatched: string;
  notCompared: string;
  bytes: string;
  fileTooLarge: string;
  chooseFileError: string;
  fileReadError: string;
}

export interface HashHmacBatchCopy {
  choose: string;
  empty: string;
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
  candidate: string;
  candidateWarning: string;
  fileReadError: string;
}

export interface HashHmacErrorCopy {
  inputLimit: string;
  inputInvalid: string;
  keyInvalid: string;
  expectedInvalid: string;
  algorithmUnsupported: string;
  timeout: string;
  crypto: string;
  worker: string;
  cancelled: string;
  fallback: string;
}

export interface HashHmacBatchErrorCopy {
  missing: string;
  cancelled: string;
  limitExceeded: string;
  fallback: string;
}

type HashHmacCopyBundle = {
  ui: HashHmacCopy;
  batch: HashHmacBatchCopy;
  errors: HashHmacErrorCopy;
  batchErrors: HashHmacBatchErrorCopy;
};

const zh: HashHmacCopyBundle = {
  ui: {
    mode: "模式",
    modes: {
      hash: "Hash",
      hmac: "HMAC",
    },
    algorithm: "算法",
    inputType: "输入类型",
    inputTypes: {
      text: "文本",
      file: "文件",
      batch: "批量文件",
    },
    outputEncoding: "输出编码",
    keyEncoding: "Key 编码",
    key: "HMAC Key",
    keyPlaceholder: "输入 HMAC Key",
    source: "UTF-8 文本",
    sourcePlaceholder: "输入要计算摘要的文本；空文本也是有效输入。",
    chooseFile: "选择文件",
    noFile: "尚未选择文件（最大 50 MiB）",
    expected: "期望摘要（可选）",
    expectedPlaceholder: "使用当前输出编码输入摘要",
    calculate: "计算",
    calculating: "正在计算…",
    cancel: "取消",
    output: "摘要结果",
    outputPlaceholder: "计算结果将在这里显示。",
    copy: "复制",
    download: "下载",
    localNotice:
      "文本、文件和 Key 仅在此浏览器中由 Web Crypto 或本地 WASM 处理；不会上传。",
    compatibilityWarning: "此算法仅应用于兼容性校验，不应用于新的安全设计。",
    corruptionWarning: "CRC 只能检测意外损坏，不能验证数据未被恶意篡改。",
    onDemandNotice:
      "此校验引擎会在首次在线使用时下载，并保存在浏览器中供后续离线使用。",
    matched: "与期望摘要匹配",
    mismatched: "与期望摘要不匹配",
    notCompared: "未提供期望摘要",
    bytes: "输入字节",
    fileTooLarge: "文件不能超过 50 MiB。",
    chooseFileError: "请先选择文件。",
    fileReadError: "无法读取所选文件。",
  },
  batch: {
    choose: "选择批量文件",
    empty:
      "选择任意类型文件；单个最大 50 MiB，整批最大 100 MiB。文件只保留在当前页面内存中。",
    selectedFiles: "已选择的批量文件",
    start: "批量计算",
    tooFew: "批量模式至少需要 2 个文件；单个文件请使用“文件”输入类型。",
    tooMany: "每批最多 {maximum} 个文件。",
    fileTooLarge: "每个文件不能超过 50 MiB。",
    batchTooLarge: "批量文件总大小不能超过 100 MiB。",
    queueFailed: "无法创建安全批次，请检查文件名和资源限制。",
    results: "批量摘要结果",
    noResults: "开始后可在这里查看逐项进度、部分失败和摘要。",
    downloadItem: "下载 {name} 的摘要",
    candidate: "{count} 组候选重复文件",
    candidateWarning:
      "只有文件大小和当前摘要都相同才会列为候选；摘要匹配不等于逐字节证明，删除文件前仍需人工确认。",
    fileReadError: "无法读取此文件。",
  },
  errors: {
    inputLimit: "文本不能超过 5 MiB，文件不能超过 50 MiB。",
    inputInvalid: "输入数据无效。",
    keyInvalid: "HMAC Key 不能为空，且必须符合所选编码。",
    expectedInvalid: "期望摘要不符合当前输出编码。",
    algorithmUnsupported: "所选算法不支持当前模式。",
    timeout: "计算超过 30 秒安全时限，已停止。",
    crypto: "浏览器密码学或本地校验引擎不可用，无法完成计算。",
    worker: "Hash / 校验和 Worker 无法完成计算。",
    cancelled: "计算已取消。",
    fallback: "计算失败。",
  },
  batchErrors: {
    missing: "摘要计算失败。",
    cancelled: "计算已取消。",
    limitExceeded: "文件或执行时间超过安全限制。",
    fallback: "摘要计算失败。",
  },
};

const en: HashHmacCopyBundle = {
  ui: {
    mode: "Mode",
    modes: {
      hash: "Hash",
      hmac: "HMAC",
    },
    algorithm: "Algorithm",
    inputType: "Input type",
    inputTypes: {
      text: "Text",
      file: "File",
      batch: "File batch",
    },
    outputEncoding: "Output encoding",
    keyEncoding: "Key encoding",
    key: "HMAC Key",
    keyPlaceholder: "Enter the HMAC key",
    source: "UTF-8 text",
    sourcePlaceholder: "Enter text to digest; empty text is also valid.",
    chooseFile: "Choose file",
    noFile: "No file selected (50 MiB max)",
    expected: "Expected digest (optional)",
    expectedPlaceholder: "Enter a digest using the selected output encoding",
    calculate: "Calculate",
    calculating: "Calculating…",
    cancel: "Cancel",
    output: "Digest result",
    outputPlaceholder: "The digest will appear here.",
    copy: "Copy",
    download: "Download",
    localNotice:
      "Text, files, and keys are processed only in this browser with Web Crypto or local WASM and are never uploaded.",
    compatibilityWarning:
      "Use this algorithm only for compatibility checks, not for new security designs.",
    corruptionWarning:
      "CRC detects accidental corruption only; it cannot prove that data was not maliciously changed.",
    onDemandNotice:
      "This checksum engine downloads on first online use and is then cached for offline use.",
    matched: "Matches expected digest",
    mismatched: "Does not match expected digest",
    notCompared: "No expected digest supplied",
    bytes: "Input bytes",
    fileTooLarge: "Files must not exceed 50 MiB.",
    chooseFileError: "Choose a file first.",
    fileReadError: "The selected file could not be read.",
  },
  batch: {
    choose: "Choose batch files",
    empty:
      "Choose files of any type, up to 50 MiB each and 100 MiB total. Files stay only in current page memory.",
    selectedFiles: "Selected batch files",
    start: "Calculate batch",
    tooFew:
      'Batch mode needs at least 2 files. Use the "File" input type for one file.',
    tooMany: "A batch can contain at most {maximum} files.",
    fileTooLarge: "Each file must not exceed 50 MiB.",
    batchTooLarge: "Batch files must not exceed 100 MiB in total.",
    queueFailed:
      "The safe batch could not be created. Check file names and resource limits.",
    results: "Batch digest results",
    noResults:
      "Start the batch to see per-file progress, partial failures, and digests.",
    downloadItem: "Download digest for {name}",
    candidate: "{count} candidate duplicate group{suffix}",
    candidateWarning:
      "Candidates share both byte length and the selected digest. A digest match is not byte-for-byte proof; verify before deleting files.",
    fileReadError: "The file could not be read.",
  },
  errors: {
    inputLimit: "Text must not exceed 5 MiB and files must not exceed 50 MiB.",
    inputInvalid: "The input data is invalid.",
    keyInvalid:
      "The HMAC key must not be empty and must match the selected encoding.",
    expectedInvalid:
      "The expected digest does not match the selected output encoding.",
    algorithmUnsupported:
      "The selected algorithm does not support the current mode.",
    timeout: "Calculation exceeded the 30-second safety limit and was stopped.",
    crypto:
      "Browser cryptography or the local checksum engine is unavailable, so calculation could not complete.",
    worker: "The Hash/checksum Worker could not complete the calculation.",
    cancelled: "Calculation was cancelled.",
    fallback: "Calculation failed.",
  },
  batchErrors: {
    missing: "Digest calculation failed.",
    cancelled: "Calculation was cancelled.",
    limitExceeded: "The file or processing time exceeds the safety limit.",
    fallback: "Digest calculation failed.",
  },
};

export const hashHmacCopyBundle: LocalizedCopy<HashHmacCopyBundle> = {
  zh,
  en,
};

export function hashHmacCopyFor(locale: Locale): HashHmacCopy {
  return localizedCopy(locale, hashHmacCopyBundle).ui;
}

export function hashHmacBatchCopyFor(locale: Locale): HashHmacBatchCopy {
  return localizedCopy(locale, hashHmacCopyBundle).batch;
}

export function hashHmacErrorCopyFor(locale: Locale): HashHmacErrorCopy {
  return localizedCopy(locale, hashHmacCopyBundle).errors;
}

export function hashHmacBatchErrorCopyFor(
  locale: Locale,
): HashHmacBatchErrorCopy {
  return localizedCopy(locale, hashHmacCopyBundle).batchErrors;
}
