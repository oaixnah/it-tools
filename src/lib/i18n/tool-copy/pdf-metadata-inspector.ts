import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PdfMetadataInspectorFieldLabels {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
}

export interface PdfMetadataInspectorCopy {
  choose: string;
  replace: string;
  inspect: string;
  cancel: string;
  clear: string;
  copy: string;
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
  pages: string;
  xmp: string;
  present: string;
  absent: string;
  none: string;
  fileTooLarge: string;
  fields: PdfMetadataInspectorFieldLabels;
}

export interface PdfMetadataInspectorErrorCopy {
  cancelled: string;
  timeout: string;
  output: string;
  file: string;
  fallback: string;
}

type PdfMetadataInspectorCopyBundle = {
  ui: PdfMetadataInspectorCopy;
  errors: PdfMetadataInspectorErrorCopy;
};

const zh: PdfMetadataInspectorCopyBundle = {
  ui: {
    choose: "选择 PDF",
    replace: "更换 PDF",
    inspect: "检查元数据",
    cancel: "取消",
    clear: "清空",
    copy: "复制 JSON",
    download: "下载 JSON 报告",
    downloaded: "已开始下载",
    inputTitle: "源 PDF",
    inputDescription: "只读检查标准文档信息和目录 XMP 元数据是否存在。",
    empty: "选择一个 PDF 开始检查。",
    privacy:
      "PDF 可从兼容工具在当前应用内存中接收；文件、文件名和元数据不上传、不记录，也不持久化。",
    limits: "单文件 25 MiB、最多 2,000 页、60 秒；加密或损坏的 PDF 会被拒绝。",
    resultTitle: "元数据报告",
    resultDescription:
      "固定输出 pdf-metadata-report.json；只报告标准 Info 字段与 XMP 存在性，不是法证扫描。",
    noResult: "检查完成后在这里查看报告。",
    pages: "页",
    xmp: "目录 XMP",
    present: "存在",
    absent: "未发现",
    none: "未设置",
    fileTooLarge: "PDF 不能超过 25 MiB。",
    fields: {
      title: "标题",
      author: "作者",
      subject: "主题",
      keywords: "关键词",
      creator: "Creator",
      producer: "Producer",
      creationDate: "创建日期",
      modificationDate: "修改日期",
    },
  },
  errors: {
    cancelled: "PDF 元数据检查已取消。",
    timeout: "PDF 元数据检查超过 60 秒安全时限。",
    output: "元数据报告超过输出上限。",
    file: "请选择有效、未加密且在资源上限内的 PDF。",
    fallback: "无法检查所选 PDF 的元数据。",
  },
};

const en: PdfMetadataInspectorCopyBundle = {
  ui: {
    choose: "Choose PDF",
    replace: "Replace PDF",
    inspect: "Inspect metadata",
    cancel: "Cancel",
    clear: "Clear",
    copy: "Copy JSON",
    download: "Download JSON report",
    downloaded: "Download started",
    inputTitle: "Source PDF",
    inputDescription:
      "Read standard document information and detect catalog XMP metadata without modifying the PDF.",
    empty: "Choose one PDF to inspect.",
    privacy:
      "A PDF can arrive from a compatible tool through current app memory. The file, file name, and metadata are never uploaded, logged, or persisted.",
    limits:
      "25 MiB, 2,000 pages, and 60 seconds. Encrypted or malformed PDFs are rejected.",
    resultTitle: "Metadata report",
    resultDescription:
      "Produces pdf-metadata-report.json. It reports standard Info fields and XMP presence, not a forensic scan.",
    noResult: "Inspect a PDF to view its report here.",
    pages: "pages",
    xmp: "Catalog XMP",
    present: "present",
    absent: "not found",
    none: "Not set",
    fileTooLarge: "The PDF must not exceed 25 MiB.",
    fields: {
      title: "Title",
      author: "Author",
      subject: "Subject",
      keywords: "Keywords",
      creator: "Creator",
      producer: "Producer",
      creationDate: "Creation date",
      modificationDate: "Modification date",
    },
  },
  errors: {
    cancelled: "PDF metadata inspection was cancelled.",
    timeout: "PDF metadata inspection exceeded the 60-second safety limit.",
    output: "The metadata report exceeds the output limit.",
    file: "Choose a valid, unencrypted PDF within the resource limits.",
    fallback: "Could not inspect the metadata of the selected PDF.",
  },
};

export const pdfMetadataInspectorCopyBundle: LocalizedCopy<PdfMetadataInspectorCopyBundle> =
  {
    zh,
    en,
  };

export function pdfMetadataInspectorCopyFor(
  locale: Locale,
): PdfMetadataInspectorCopy {
  return localizedCopy(locale, pdfMetadataInspectorCopyBundle).ui;
}

export function pdfMetadataInspectorErrorCopyFor(
  locale: Locale,
): PdfMetadataInspectorErrorCopy {
  return localizedCopy(locale, pdfMetadataInspectorCopyBundle).errors;
}
