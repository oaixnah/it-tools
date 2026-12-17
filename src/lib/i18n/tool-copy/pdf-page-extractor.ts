import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PdfPageExtractorCopy {
  choose: string;
  replace: string;
  extract: string;
  cancel: string;
  clear: string;
  download: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  selection: string;
  placeholder: string;
  selectionHelp: string;
  empty: string;
  privacy: string;
  limits: string;
  resultTitle: string;
  resultDescription: string;
  noResult: string;
  sourcePages: string;
  extractedPages: string;
  order: string;
  fileTooLarge: string;
}

export interface PdfPageExtractorErrorCopy {
  cancelled: string;
  timeout: string;
  selection: string;
  output: string;
  file: string;
  fallback: string;
}

type PdfPageExtractorCopyBundle = {
  ui: PdfPageExtractorCopy;
  errors: PdfPageExtractorErrorCopy;
};

const zh: PdfPageExtractorCopyBundle = {
  ui: {
    choose: "选择 PDF",
    replace: "更换 PDF",
    extract: "提取页面",
    cancel: "取消",
    clear: "清空",
    download: "下载提取 PDF",
    downloaded: "已开始下载",
    inputTitle: "源 PDF 与页范围",
    inputDescription: "按声明顺序提取单页或范围；降序范围和重复页会原样保留。",
    selection: "页面与范围",
    placeholder: "1,3-5,8-6",
    selectionHelp: "使用英文逗号分隔，例如 1,3-5,8-6；最多展开为 2,000 页。",
    empty: "选择一个 PDF 后输入页范围。",
    privacy:
      "文件、页范围和结果只保留在当前浏览器内存中，不上传、不记录，也不进入历史或工作区。",
    limits:
      "单文件 25 MiB、最多提取 2,000 页、输出 100 MiB；加密或损坏的 PDF 会被拒绝。",
    resultTitle: "提取结果",
    resultDescription:
      "生成固定名 extracted-pages.pdf；修改会使现有数字签名失效。",
    noResult: "提取完成后可在这里下载结果。",
    sourcePages: "源页数",
    extractedPages: "提取页数",
    order: "输出页序",
    fileTooLarge: "PDF 不能超过 25 MiB。",
  },
  errors: {
    cancelled: "PDF 页面提取已取消。",
    timeout: "PDF 页面提取超过 60 秒安全时限。",
    selection: "页范围无效、越界或展开后超过 2,000 页。",
    output: "提取结果超过 100 MiB 输出上限。",
    file: "请选择有效、未加密且在资源上限内的 PDF。",
    fallback: "无法提取所选 PDF 页面。",
  },
};

const en: PdfPageExtractorCopyBundle = {
  ui: {
    choose: "Choose PDF",
    replace: "Replace PDF",
    extract: "Extract pages",
    cancel: "Cancel",
    clear: "Clear",
    download: "Download extracted PDF",
    downloaded: "Download started",
    inputTitle: "Source PDF and page ranges",
    inputDescription:
      "Extract pages and ranges in declared order. Descending ranges and duplicates are preserved.",
    selection: "Pages and ranges",
    placeholder: "1,3-5,8-6",
    selectionHelp:
      "Separate entries with commas, for example 1,3-5,8-6. Expands to at most 2,000 pages.",
    empty: "Choose one PDF and enter page ranges.",
    privacy:
      "The file, page ranges, and result remain only in browser memory. They are never uploaded, logged, or written to history or the workspace.",
    limits:
      "25 MiB input, 2,000 extracted pages, and 100 MiB output. Encrypted or malformed PDFs are rejected.",
    resultTitle: "Extraction result",
    resultDescription:
      "Produces extracted-pages.pdf. Modification invalidates existing digital signatures.",
    noResult: "Extract pages to download the result here.",
    sourcePages: "source pages",
    extractedPages: "extracted pages",
    order: "Output page order",
    fileTooLarge: "The PDF must not exceed 25 MiB.",
  },
  errors: {
    cancelled: "PDF page extraction was cancelled.",
    timeout: "PDF page extraction exceeded the 60-second safety limit.",
    selection:
      "The page selection is invalid, out of range, or expands beyond 2,000 pages.",
    output: "The extracted result exceeds the 100 MiB output limit.",
    file: "Choose a valid, unencrypted PDF within the resource limits.",
    fallback: "Could not extract pages from the selected PDF.",
  },
};

export const pdfPageExtractorCopyBundle: LocalizedCopy<PdfPageExtractorCopyBundle> =
  {
    zh,
    en,
  };

export function pdfPageExtractorCopyFor(locale: Locale): PdfPageExtractorCopy {
  return localizedCopy(locale, pdfPageExtractorCopyBundle).ui;
}

export function pdfPageExtractorErrorCopyFor(
  locale: Locale,
): PdfPageExtractorErrorCopy {
  return localizedCopy(locale, pdfPageExtractorCopyBundle).errors;
}
