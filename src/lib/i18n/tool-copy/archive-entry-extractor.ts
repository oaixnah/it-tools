import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ArchiveEntryExtractorCopy {
  choose: string;
  inspect: string;
  extract: string;
  cancel: string;
  clear: string;
  download: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  privacy: string;
  limits: string;
  noFile: string;
  entriesTitle: string;
  noEntries: string;
  resultTitle: string;
  resultDescription: string;
  noResult: string;
  gzipPayload: string;
  fileTooLarge: string;
}

export interface ArchiveEntryExtractorErrorCopy {
  cancelled: string;
  timeout: string;
  entryIndex: string;
  entries: string;
  format: string;
  fallback: string;
}

type ArchiveEntryExtractorCopyBundle = {
  ui: ArchiveEntryExtractorCopy;
  errors: ArchiveEntryExtractorErrorCopy;
};

const zh: ArchiveEntryExtractorCopyBundle = {
  ui: {
    choose: "选择归档文件",
    inspect: "列出可提取文件",
    extract: "提取所选文件",
    cancel: "取消",
    clear: "清空",
    download: "下载提取文件",
    downloaded: "已开始下载",
    inputTitle: "归档与条目选择",
    inputDescription:
      "安全列出 ZIP、TAR、Gzip 或 TAR.GZ 中的普通文件，再选择一个条目提取。",
    privacy:
      "归档可从兼容工具在当前应用内存中接收；路径和提取字节不上传、不记录、不持久化，提取结果可继续发送。",
    limits:
      "归档 100 MiB、10,000 条目、展开总量 100 MiB、单次输出 50 MiB；链接、加密、ZIP64 与危险路径会被拒绝。",
    noFile: "选择一个受支持的归档文件。",
    entriesTitle: "可提取普通文件",
    noEntries: "列出归档后在这里选择条目。",
    resultTitle: "提取结果",
    resultDescription:
      "源路径仅用于当前选择；下载名固定为 extracted-entry.bin。",
    noResult: "提取完成后可在这里下载固定名文件。",
    gzipPayload: "Gzip 载荷",
    fileTooLarge: "归档文件不能超过 100 MiB。",
  },
  errors: {
    cancelled: "归档处理已取消。",
    timeout: "归档处理超过 60 秒安全时限。",
    entryIndex: "所选条目无法安全提取或完整性校验失败。",
    entries: "归档含危险路径、重复路径、链接、特殊条目或超出资源上限。",
    format:
      "仅支持无加密的 ZIP、TAR、Gzip 或 TAR.GZ，且不支持 ZIP64 或多磁盘归档。",
    fallback: "无法安全读取所选归档文件。",
  },
};

const en: ArchiveEntryExtractorCopyBundle = {
  ui: {
    choose: "Choose archive",
    inspect: "List extractable files",
    extract: "Extract selected file",
    cancel: "Cancel",
    clear: "Clear",
    download: "Download extracted file",
    downloaded: "Download started",
    inputTitle: "Archive and entry selection",
    inputDescription:
      "Safely list regular files in ZIP, TAR, Gzip, or TAR.GZ, then select one entry to extract.",
    privacy:
      "An archive can arrive from a compatible tool through current app memory. Paths and extracted bytes are never uploaded, logged, or persisted, and the extracted result can be sent onward.",
    limits:
      "100 MiB archive, 10,000 entries, 100 MiB expanded total, and 50 MiB per output. Links, encryption, ZIP64, and unsafe paths are rejected.",
    noFile: "Choose a supported archive file.",
    entriesTitle: "Extractable regular files",
    noEntries: "List the archive to choose an entry here.",
    resultTitle: "Extracted result",
    resultDescription:
      "The source path is used only for current selection. The download name is fixed to extracted-entry.bin.",
    noResult: "Extract an entry to download the fixed-name file here.",
    gzipPayload: "Gzip payload",
    fileTooLarge: "The archive file must not exceed 100 MiB.",
  },
  errors: {
    cancelled: "Archive processing was cancelled.",
    timeout: "Archive processing exceeded the 60-second safety limit.",
    entryIndex:
      "The selected entry could not be extracted safely or failed integrity validation.",
    entries:
      "The archive contains unsafe paths, duplicate paths, links, special entries, or exceeds resource limits.",
    format:
      "Only unencrypted ZIP, TAR, Gzip, or TAR.GZ is supported; ZIP64 and multi-disk archives are not supported.",
    fallback: "Could not read the selected archive safely.",
  },
};

export const archiveEntryExtractorCopyBundle: LocalizedCopy<ArchiveEntryExtractorCopyBundle> =
  {
    zh,
    en,
  };

export function archiveEntryExtractorCopyFor(
  locale: Locale,
): ArchiveEntryExtractorCopy {
  return localizedCopy(locale, archiveEntryExtractorCopyBundle).ui;
}

export function archiveEntryExtractorErrorCopyFor(
  locale: Locale,
): ArchiveEntryExtractorErrorCopy {
  return localizedCopy(locale, archiveEntryExtractorCopyBundle).errors;
}
