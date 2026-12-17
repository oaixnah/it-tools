import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PdfMergerCopy {
  choose: string;
  merge: string;
  cancel: string;
  clear: string;
  remove: string;
  moveUp: string;
  moveDown: string;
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
  pages: string;
  fileTooLarge: string;
  tooMany: string;
  totalTooLarge: string;
}

export interface PdfMergerErrorCopy {
  cancelled: string;
  timeout: string;
  pages: string;
  output: string;
  files: string;
  fallback: string;
}

type PdfMergerCopyBundle = {
  ui: PdfMergerCopy;
  errors: PdfMergerErrorCopy;
};

const zh: PdfMergerCopyBundle = {
  ui: {
    choose: "添加 PDF",
    merge: "合并 PDF",
    cancel: "取消",
    clear: "清空",
    remove: "移除",
    moveUp: "上移",
    moveDown: "下移",
    download: "下载合并 PDF",
    downloaded: "已开始下载",
    inputTitle: "PDF 文件与顺序",
    inputDescription: "按列表顺序合并 2–20 个 PDF；可在处理前调整顺序。",
    empty: "至少添加两个 PDF 文件。",
    privacy:
      "文件只在此浏览器的可取消 Worker 中处理，不上传、不记录，也不进入草稿、历史或工作区。",
    limits:
      "单文件 25 MiB、总计 75 MiB、最多 2,000 页；加密或损坏的 PDF 会被拒绝。",
    resultTitle: "合并结果",
    resultDescription:
      "生成固定名 merged.pdf；任何 PDF 修改都会使现有数字签名失效。",
    noResult: "合并完成后可在这里下载结果。",
    files: "文件",
    pages: "页",
    fileTooLarge: "每个 PDF 不能超过 25 MiB。",
    tooMany: "一次最多选择 20 个 PDF。",
    totalTooLarge: "所选 PDF 总计不能超过 75 MiB。",
  },
  errors: {
    cancelled: "PDF 合并已取消。",
    timeout: "PDF 合并超过 60 秒安全时限。",
    pages: "所选 PDF 总页数超过 2,000 页。",
    output: "合并结果超过 100 MiB 输出上限。",
    files: "请检查 PDF 数量、格式、加密状态或文件结构。",
    fallback: "无法合并所选 PDF。",
  },
};

const en: PdfMergerCopyBundle = {
  ui: {
    choose: "Add PDFs",
    merge: "Merge PDFs",
    cancel: "Cancel",
    clear: "Clear",
    remove: "Remove",
    moveUp: "Move up",
    moveDown: "Move down",
    download: "Download merged PDF",
    downloaded: "Download started",
    inputTitle: "PDF files and order",
    inputDescription:
      "Merge 2–20 PDFs in list order. Reorder them before processing.",
    empty: "Add at least two PDF files.",
    privacy:
      "Files are processed only in a cancellable browser Worker. They are never uploaded, logged, or written to drafts, history, or the workspace.",
    limits:
      "25 MiB per file, 75 MiB total, and 2,000 pages. Encrypted or malformed PDFs are rejected.",
    resultTitle: "Merged result",
    resultDescription:
      "Produces the fixed name merged.pdf. Any PDF modification invalidates existing digital signatures.",
    noResult: "Merge files to download the result here.",
    files: "files",
    pages: "pages",
    fileTooLarge: "Each PDF must not exceed 25 MiB.",
    tooMany: "Choose at most 20 PDFs.",
    totalTooLarge: "Selected PDFs must not exceed 75 MiB in total.",
  },
  errors: {
    cancelled: "PDF merge was cancelled.",
    timeout: "PDF merge exceeded the 60-second safety limit.",
    pages: "The selected PDFs exceed 2,000 total pages.",
    output: "The merged result exceeds the 100 MiB output limit.",
    files: "Check the PDF count, format, encryption status, or file structure.",
    fallback: "Could not merge the selected PDFs.",
  },
};

export const pdfMergerCopyBundle: LocalizedCopy<PdfMergerCopyBundle> = {
  zh,
  en,
};

export function pdfMergerCopyFor(locale: Locale): PdfMergerCopy {
  return localizedCopy(locale, pdfMergerCopyBundle).ui;
}

export function pdfMergerErrorCopyFor(locale: Locale): PdfMergerErrorCopy {
  return localizedCopy(locale, pdfMergerCopyBundle).errors;
}
