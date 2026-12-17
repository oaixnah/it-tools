import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ArchiveCreatorCopy {
  choose: string;
  create: string;
  cancel: string;
  clear: string;
  remove: string;
  path: string;
  format: string;
  download: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  empty: string;
  privacy: string;
  limits: string;
  resultTitle: string;
  resultDescription: string;
  noResult: string;
  files: string;
  fileTooLarge: string;
  tooMany: string;
  totalTooLarge: string;
}

export interface ArchiveCreatorErrorCopy {
  cancelled: string;
  timeout: string;
  format: string;
  output: string;
  path: string;
  fallback: string;
}

type ArchiveCreatorCopyBundle = {
  ui: ArchiveCreatorCopy;
  errors: ArchiveCreatorErrorCopy;
};

const zh: ArchiveCreatorCopyBundle = {
  ui: {
    choose: "添加文件",
    create: "创建归档",
    cancel: "取消",
    clear: "清空",
    remove: "移除",
    path: "归档路径",
    format: "输出格式",
    download: "下载归档",
    downloaded: "已开始下载",
    inputTitle: "文件与归档格式",
    inputDescription: "把 1–100 个普通文件确定性打包为 ZIP、TAR 或 TAR.GZ。",
    empty: "添加至少一个文件。",
    privacy:
      "文件可从兼容工具在当前应用内存中接收；文件、路径和结果不上传、不记录、不持久化，归档结果可继续发送。",
    limits:
      "最多 100 个文件；单文件 25 MiB、输入与输出各 100 MiB。源时间、权限和所有者不会写入归档。",
    resultTitle: "创建结果",
    resultDescription: "条目按路径排序，使用固定元数据和固定下载名。",
    noResult: "归档创建完成后可在这里下载。",
    files: "个文件",
    fileTooLarge: "每个文件不能超过 25 MiB。",
    tooMany: "一次最多添加 100 个文件。",
    totalTooLarge: "输入文件总计不能超过 100 MiB。",
  },
  errors: {
    cancelled: "归档创建已取消。",
    timeout: "归档创建超过 60 秒安全时限。",
    format: "请选择 ZIP、TAR 或 TAR.GZ。",
    output: "归档超过 100 MiB 输出上限。",
    path: "归档路径必须唯一、相对且不含穿越、反斜杠或控制字符。",
    fallback: "无法安全创建归档，请检查文件数量、大小和路径。",
  },
};

const en: ArchiveCreatorCopyBundle = {
  ui: {
    choose: "Add files",
    create: "Create archive",
    cancel: "Cancel",
    clear: "Clear",
    remove: "Remove",
    path: "Archive path",
    format: "Output format",
    download: "Download archive",
    downloaded: "Download started",
    inputTitle: "Files and archive format",
    inputDescription:
      "Package 1–100 regular files deterministically as ZIP, TAR, or TAR.GZ.",
    empty: "Add at least one file.",
    privacy:
      "A file can arrive from a compatible tool through current app memory. Files, paths, and results are never uploaded, logged, or persisted, and created archives can be sent onward.",
    limits:
      "Up to 100 files; 25 MiB per file and 100 MiB total input/output. Source timestamps, permissions, and ownership are not stored.",
    resultTitle: "Created archive",
    resultDescription:
      "Entries are path-sorted with fixed metadata and a fixed download name.",
    noResult: "Create an archive to download it here.",
    files: "files",
    fileTooLarge: "Each file must be no larger than 25 MiB.",
    tooMany: "Add at most 100 files.",
    totalTooLarge: "Input files must not exceed 100 MiB in total.",
  },
  errors: {
    cancelled: "Archive creation was cancelled.",
    timeout: "Archive creation exceeded the 60-second safety limit.",
    format: "Choose ZIP, TAR, or TAR.GZ.",
    output: "The archive exceeds the 100 MiB output limit.",
    path: "Archive paths must be unique, relative, and contain no traversal, backslashes, or control characters.",
    fallback:
      "Could not create the archive safely. Check the file count, sizes, and paths.",
  },
};

export const archiveCreatorCopyBundle: LocalizedCopy<ArchiveCreatorCopyBundle> =
  {
    zh,
    en,
  };

export function archiveCreatorCopyFor(locale: Locale): ArchiveCreatorCopy {
  return localizedCopy(locale, archiveCreatorCopyBundle).ui;
}

export function archiveCreatorErrorCopyFor(
  locale: Locale,
): ArchiveCreatorErrorCopy {
  return localizedCopy(locale, archiveCreatorCopyBundle).errors;
}
