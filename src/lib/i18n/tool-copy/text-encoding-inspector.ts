import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type {
  EncodingEvidence,
  TextEncodingDiagnosticCode,
} from "@/lib/tools/file-inspection/text-encoding-types";

export interface TextEncodingInspectorCopy {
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
  primary: string;
  evidence: string;
  bom: string;
  strictUtf8: string;
  likelyBinary: string;
  candidates: string;
  diagnostics: string;
  preview: string;
  previewDescription: string;
  none: string;
  yes: string;
  no: string;
  unavailable: string;
  confidence: string;
  language: string;
  previewMeta: string;
}

export type TextEncodingInspectorEvidenceCopy = Record<
  EncodingEvidence,
  string
>;

export type TextEncodingInspectorDiagnosticCopy = Record<
  TextEncodingDiagnosticCode,
  string
>;

export interface TextEncodingInspectorErrorCopy {
  cancelled: string;
  timeout: string;
  worker: string;
  file: string;
  fallback: string;
}

type TextEncodingInspectorCopyBundle = {
  ui: TextEncodingInspectorCopy;
  evidence: TextEncodingInspectorEvidenceCopy;
  diagnostics: TextEncodingInspectorDiagnosticCopy;
  errors: TextEncodingInspectorErrorCopy;
};

const zh: TextEncodingInspectorCopyBundle = {
  ui: {
    choose: "选择文件",
    selected: "已选择文件",
    inspect: "检查文本编码",
    cancel: "取消",
    clear: "清空",
    copy: "复制 JSON 报告",
    download: "下载 JSON",
    downloaded: "已开始下载",
    inputTitle: "本地文本文件",
    inputDescription: "最多读取文件开头 256 KiB；预览最多使用 16 KiB。",
    privacy:
      "文件可从兼容工具在当前应用内存中接收；文件名、原始字节和预览文本不上传、不记录、不持久化，报告仍不含这些内容。",
    empty: "选择文件后开始检查。",
    resultTitle: "文本编码报告",
    resultDescription:
      "BOM 与严格 Unicode 验证优先；统计候选只作为启发式证据。",
    primary: "主结论",
    evidence: "证据",
    bom: "BOM",
    strictUtf8: "严格 UTF-8",
    likelyBinary: "疑似二进制",
    candidates: "统计与结构候选",
    diagnostics: "诊断",
    preview: "只读预览",
    previewDescription: "预览不会进入复制或下载的报告。",
    none: "无",
    yes: "是",
    no: "否",
    unavailable: "没有安全可用的文本预览。",
    confidence: "置信度",
    language: "语言",
    previewMeta: "预览字符",
  },
  evidence: {
    bom: "BOM 确定证据",
    strict: "严格 Unicode 验证",
    structural: "无 BOM 结构推断",
    heuristic: "统计候选",
    ambiguous: "ASCII 歧义",
    none: "无结论",
  },
  diagnostics: {
    EMPTY_FILE: "文件为空。",
    SHORT_SAMPLE: "样本较短，结论可能有限。",
    ASCII_AMBIGUOUS: "纯 ASCII 可由多种兼容编码表示。",
    NO_BOM_INFERENCE: "该结论没有 BOM，只能视为推断。",
    TRUNCATED_CODE_UNIT: "切片末尾的不完整 UTF 码元已安全移除。",
    INVALID_UNICODE_SEQUENCE: "样本含有不符合声明 Unicode 编码的序列。",
    LOW_CONFIDENCE: "统计候选置信度较低。",
    LIKELY_BINARY: "控制字符或 NUL 分布显示该文件可能是二进制。",
    UNSUPPORTED_PREVIEW_ENCODING: "浏览器不支持用该候选生成严格预览。",
    PREVIEW_TRUNCATED: "预览已按安全上限截断。",
  },
  errors: {
    cancelled: "文本编码检查已取消。",
    timeout: "文本编码检查超过 30 秒安全时限。",
    worker: "文件检查组件不可用；请先联网打开并使用一次此工具。",
    file: "无法读取所选文件。",
    fallback: "无法检查该文件的文本编码。",
  },
};

const en: TextEncodingInspectorCopyBundle = {
  ui: {
    choose: "Choose file",
    selected: "Selected file",
    inspect: "Inspect text encoding",
    cancel: "Cancel",
    clear: "Clear",
    copy: "Copy JSON report",
    download: "Download JSON",
    downloaded: "Download started",
    inputTitle: "Local text file",
    inputDescription:
      "Reads at most the first 256 KiB; the preview uses at most 16 KiB.",
    privacy:
      "A file can arrive from a compatible tool through current app memory. Its name, raw bytes, and preview text are never uploaded, logged, or persisted, and remain excluded from the report.",
    empty: "Choose a file to begin.",
    resultTitle: "Text encoding report",
    resultDescription:
      "BOM and strict Unicode validation take priority; statistical candidates remain heuristic.",
    primary: "Primary conclusion",
    evidence: "Evidence",
    bom: "BOM",
    strictUtf8: "Strict UTF-8",
    likelyBinary: "Likely binary",
    candidates: "Structural and statistical candidates",
    diagnostics: "Diagnostics",
    preview: "Read-only preview",
    previewDescription:
      "The preview is never included in copied or downloaded reports.",
    none: "None",
    yes: "Yes",
    no: "No",
    unavailable: "No safe text preview is available.",
    confidence: "Confidence",
    language: "Language",
    previewMeta: "Preview characters",
  },
  evidence: {
    bom: "BOM evidence",
    strict: "Strict Unicode validation",
    structural: "No-BOM structural inference",
    heuristic: "Statistical candidate",
    ambiguous: "ASCII ambiguity",
    none: "No conclusion",
  },
  diagnostics: {
    EMPTY_FILE: "The file is empty.",
    SHORT_SAMPLE: "The sample is short, so conclusions may be limited.",
    ASCII_AMBIGUOUS:
      "Pure ASCII can be represented by multiple compatible encodings.",
    NO_BOM_INFERENCE: "This conclusion has no BOM and remains an inference.",
    TRUNCATED_CODE_UNIT:
      "An incomplete UTF code unit at the slice boundary was safely removed.",
    INVALID_UNICODE_SEQUENCE:
      "The sample contains a sequence invalid for the claimed Unicode encoding.",
    LOW_CONFIDENCE: "The statistical candidate has low confidence.",
    LIKELY_BINARY:
      "The control-character or NUL distribution suggests binary data.",
    UNSUPPORTED_PREVIEW_ENCODING:
      "The browser cannot create a strict preview for this candidate.",
    PREVIEW_TRUNCATED: "The preview was truncated at its safety limit.",
  },
  errors: {
    cancelled: "Text encoding inspection was cancelled.",
    timeout: "Text encoding inspection exceeded the 30-second safety limit.",
    worker:
      "The file inspection component is unavailable. Connect to the internet and open this tool once first.",
    file: "The selected file could not be read.",
    fallback: "Could not inspect the text encoding of the file.",
  },
};

export const textEncodingInspectorCopyBundle: LocalizedCopy<TextEncodingInspectorCopyBundle> =
  {
    zh,
    en,
  };

export function textEncodingInspectorCopyFor(
  locale: Locale,
): TextEncodingInspectorCopy {
  return localizedCopy(locale, textEncodingInspectorCopyBundle).ui;
}

export function textEncodingInspectorEvidenceCopyFor(
  locale: Locale,
): TextEncodingInspectorEvidenceCopy {
  return localizedCopy(locale, textEncodingInspectorCopyBundle).evidence;
}

export function textEncodingInspectorDiagnosticCopyFor(
  locale: Locale,
): TextEncodingInspectorDiagnosticCopy {
  return localizedCopy(locale, textEncodingInspectorCopyBundle).diagnostics;
}

export function textEncodingInspectorErrorCopyFor(
  locale: Locale,
): TextEncodingInspectorErrorCopy {
  return localizedCopy(locale, textEncodingInspectorCopyBundle).errors;
}
