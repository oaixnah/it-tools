import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PdfMetadataRemoverCopy {
  choose: string;
  replace: string;
  remove: string;
  cancel: string;
  clear: string;
  download: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  empty: string;
  privacy: string;
  limits: string;
  resultTitle: string;
  resultDescription: string;
  disclaimer: string;
  noResult: string;
  pages: string;
  info: string;
  xmp: string;
  untouched: string;
  fileTooLarge: string;
}

export interface PdfMetadataRemoverErrorCopy {
  timeout: string;
  output: string;
  file: string;
  fallback: string;
}

type PdfMetadataRemoverCopyBundle = {
  ui: PdfMetadataRemoverCopy;
  errors: PdfMetadataRemoverErrorCopy;
};

const zh: PdfMetadataRemoverCopyBundle = {
  ui: {
    choose: "选择 PDF",
    replace: "更换 PDF",
    remove: "清除元数据",
    cancel: "取消",
    clear: "清空",
    download: "下载已清除 PDF",
    downloaded: "已开始下载",
    inputTitle: "源 PDF",
    inputDescription: "删除文档 Info 字典和目录 XMP 元数据。",
    empty: "选择一个 PDF 开始清除。",
    privacy:
      "PDF 与结果只保留在当前应用内存中；结果可发送到兼容 PDF 工具，不上传、不记录、不持久化。",
    limits:
      "25 MiB、2,000 页、100 MiB 输出和 60 秒；写入会使现有数字签名失效。",
    resultTitle: "清除结果",
    resultDescription: "固定输出 metadata-cleared.pdf；这不是法证级脱敏。",
    disclaimer: "不检查页面内容、附件、表单、批注或任意私有对象。",
    noResult: "清除完成后可在这里下载。",
    pages: "页",
    info: "Info 已删除",
    xmp: "XMP 已删除",
    untouched: "源文件未包含",
    fileTooLarge: "PDF 不能超过 25 MiB。",
  },
  errors: {
    timeout: "PDF 元数据清除超过 60 秒安全时限。",
    output: "清除结果超过 100 MiB 输出上限。",
    file: "请选择有效、未加密且在资源上限内的 PDF。",
    fallback: "无法清除所选 PDF 的元数据。",
  },
};

const en: PdfMetadataRemoverCopyBundle = {
  ui: {
    choose: "Choose PDF",
    replace: "Replace PDF",
    remove: "Remove metadata",
    cancel: "Cancel",
    clear: "Clear",
    download: "Download cleared PDF",
    downloaded: "Download started",
    inputTitle: "Source PDF",
    inputDescription:
      "Remove the document Info dictionary and catalog XMP metadata.",
    empty: "Choose one PDF to clear.",
    privacy:
      "The PDF and result stay only in current app memory. The result can be sent to compatible PDF tools and is never uploaded, logged, or persisted.",
    limits:
      "25 MiB, 2,000 pages, 100 MiB output, and 60 seconds. Writing invalidates existing digital signatures.",
    resultTitle: "Removal result",
    resultDescription:
      "Produces metadata-cleared.pdf. This is not forensic sanitization.",
    disclaimer:
      "Page content, attachments, forms, annotations, and arbitrary private objects are not inspected.",
    noResult: "Remove metadata to download the result here.",
    pages: "pages",
    info: "Info removed",
    xmp: "XMP removed",
    untouched: "not present",
    fileTooLarge: "The PDF must not exceed 25 MiB.",
  },
  errors: {
    timeout: "PDF metadata removal exceeded the 60-second safety limit.",
    output: "The cleared result exceeds the 100 MiB output limit.",
    file: "Choose a valid, unencrypted PDF within the resource limits.",
    fallback: "Could not remove metadata from the selected PDF.",
  },
};

export const pdfMetadataRemoverCopyBundle: LocalizedCopy<PdfMetadataRemoverCopyBundle> =
  {
    zh,
    en,
  };

export function pdfMetadataRemoverCopyFor(
  locale: Locale,
): PdfMetadataRemoverCopy {
  return localizedCopy(locale, pdfMetadataRemoverCopyBundle).ui;
}

export function pdfMetadataRemoverErrorCopyFor(
  locale: Locale,
): PdfMetadataRemoverErrorCopy {
  return localizedCopy(locale, pdfMetadataRemoverCopyBundle).errors;
}
