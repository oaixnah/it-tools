import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ArchiveInspectorCopy {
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
  limits: string;
  empty: string;
  resultTitle: string;
  resultDescription: string;
  format: string;
  fileSize: string;
  inspectedBytes: string;
  declaredEntries: string;
  listedEntries: string;
  encryptedEntries: string;
  entries: string;
  entryTable: string;
  path: string;
  kind: string;
  size: string;
  compressed: string;
  method: string;
  modified: string;
  encrypted: string;
  yes: string;
  no: string;
  none: string;
  unknown: string;
  diagnostics: string;
}

export type ArchiveInspectorDiagnosticCopy = Record<string, string>;

export interface ArchiveInspectorErrorCopy {
  cancelled: string;
  timeout: string;
  worker: string;
  metadata: string;
  file: string;
  fallback: string;
}

type ArchiveInspectorCopyBundle = {
  ui: ArchiveInspectorCopy;
  diagnostics: ArchiveInspectorDiagnosticCopy;
  errors: ArchiveInspectorErrorCopy;
};

const zh: ArchiveInspectorCopyBundle = {
  ui: {
    choose: "选择归档文件",
    selected: "已选择文件",
    inspect: "检查归档",
    cancel: "取消",
    clear: "清空",
    copy: "复制 JSON 报告",
    download: "下载 JSON",
    downloaded: "已开始下载",
    inputTitle: "本地归档文件",
    inputDescription: "只读检查 ZIP、TAR 或 Gzip 的结构元数据，不解压内容。",
    privacy:
      "归档可从兼容工具在当前应用内存中接收；归档、条目名称和报告不上传、不记录、不持久化。",
    limits: "最多列出 10,000 个条目并读取 8 MiB 目录或头部数据。",
    empty: "选择归档文件后开始检查。",
    resultTitle: "归档结构报告",
    resultDescription: "报告仅包含结构元数据；加密条目只标记，不尝试破解。",
    format: "格式",
    fileSize: "文件大小",
    inspectedBytes: "已检查元数据",
    declaredEntries: "声明条目数",
    listedEntries: "已列出条目",
    encryptedEntries: "加密条目",
    entries: "条目",
    entryTable: "可滚动归档条目表",
    path: "路径",
    kind: "类型",
    size: "原始大小",
    compressed: "压缩大小",
    method: "方法",
    modified: "修改时间",
    encrypted: "加密",
    yes: "是",
    no: "否",
    none: "无",
    unknown: "未知",
    diagnostics: "诊断",
  },
  diagnostics: {
    EMPTY_FILE: "文件为空，没有可检查的归档结构。",
    UNSUPPORTED_FORMAT: "文件不是首版支持的 ZIP、TAR 或 Gzip 格式。",
    TRUNCATED_ARCHIVE: "归档结构被截断，无法继续安全读取。",
    CORRUPT_STRUCTURE: "归档目录或头部结构无效。",
    ENCRYPTED_ENTRY: "归档包含加密条目；本工具不会解密或破解。",
    RESOURCE_LIMIT: "已达到 10,000 条目或 8 MiB 元数据安全上限。",
    UNSUPPORTED_ZIP64: "归档使用当前版本不完整支持的 ZIP64 元数据。",
    UNSUPPORTED_MULTIDISK: "当前版本不支持多磁盘 ZIP。",
    NAME_ENCODING_FALLBACK:
      "部分 ZIP 条目名称缺少 UTF-8 标记，已使用安全替代解码。",
  },
  errors: {
    cancelled: "归档检查已取消。",
    timeout: "归档检查超过 30 秒安全时限。",
    worker: "文件检查组件不可用；请先联网打开并使用一次此工具。",
    metadata: "归档元数据超过 8 MiB 安全上限。",
    file: "无法读取所选归档文件。",
    fallback: "无法检查该归档。",
  },
};

const en: ArchiveInspectorCopyBundle = {
  ui: {
    choose: "Choose archive",
    selected: "Selected file",
    inspect: "Inspect archive",
    cancel: "Cancel",
    clear: "Clear",
    copy: "Copy JSON report",
    download: "Download JSON",
    downloaded: "Download started",
    inputTitle: "Local archive file",
    inputDescription:
      "Read ZIP, TAR, or Gzip structure metadata without extracting content.",
    privacy:
      "An archive can arrive from a compatible tool through current app memory. The archive, entry names, and report are never uploaded, logged, or persisted.",
    limits:
      "Lists at most 10,000 entries and reads at most 8 MiB of directory or header data.",
    empty: "Choose an archive to begin.",
    resultTitle: "Archive structure report",
    resultDescription:
      "The report contains structure metadata only. Encrypted entries are flagged, never cracked.",
    format: "Format",
    fileSize: "File size",
    inspectedBytes: "Inspected metadata",
    declaredEntries: "Declared entries",
    listedEntries: "Listed entries",
    encryptedEntries: "Encrypted entries",
    entries: "Entries",
    entryTable: "Scrollable archive entry table",
    path: "Path",
    kind: "Kind",
    size: "Original size",
    compressed: "Compressed size",
    method: "Method",
    modified: "Modified",
    encrypted: "Encrypted",
    yes: "Yes",
    no: "No",
    none: "None",
    unknown: "Unknown",
    diagnostics: "Diagnostics",
  },
  diagnostics: {
    EMPTY_FILE: "The file is empty and has no archive structure to inspect.",
    UNSUPPORTED_FORMAT:
      "The file is not a ZIP, TAR, or Gzip archive supported by this version.",
    TRUNCATED_ARCHIVE:
      "The archive structure is truncated and cannot be read safely.",
    CORRUPT_STRUCTURE: "The archive directory or header structure is invalid.",
    ENCRYPTED_ENTRY:
      "The archive contains encrypted entries. This tool never decrypts or cracks them.",
    RESOURCE_LIMIT:
      "The 10,000-entry or 8 MiB metadata safety limit was reached.",
    UNSUPPORTED_ZIP64:
      "The archive uses ZIP64 metadata not fully supported by this version.",
    UNSUPPORTED_MULTIDISK:
      "Multi-disk ZIP archives are not supported by this version.",
    NAME_ENCODING_FALLBACK:
      "Some ZIP entry names lack a UTF-8 flag and use safe fallback decoding.",
  },
  errors: {
    cancelled: "Archive inspection was cancelled.",
    timeout: "Archive inspection exceeded the 30-second safety limit.",
    worker:
      "The file inspection component is unavailable. Open and use this tool once while online.",
    metadata: "Archive metadata exceeds the 8 MiB safety limit.",
    file: "Could not read the selected archive file.",
    fallback: "Could not inspect the archive.",
  },
};

export const archiveInspectorCopyBundle: LocalizedCopy<ArchiveInspectorCopyBundle> =
  {
    zh,
    en,
  };

export function archiveInspectorCopyFor(locale: Locale): ArchiveInspectorCopy {
  return localizedCopy(locale, archiveInspectorCopyBundle).ui;
}

export function archiveInspectorDiagnosticCopyFor(
  locale: Locale,
): ArchiveInspectorDiagnosticCopy {
  return localizedCopy(locale, archiveInspectorCopyBundle).diagnostics;
}

export function archiveInspectorErrorCopyFor(
  locale: Locale,
): ArchiveInspectorErrorCopy {
  return localizedCopy(locale, archiveInspectorCopyBundle).errors;
}
