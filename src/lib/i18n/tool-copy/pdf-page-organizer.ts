import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PdfPageOrganizerCopy {
  choose: string;
  replace: string;
  organize: string;
  cancel: string;
  clear: string;
  download: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  instructions: string;
  placeholder: string;
  instructionsHelp: string;
  empty: string;
  privacy: string;
  limits: string;
  resultTitle: string;
  resultDescription: string;
  noResult: string;
  sourcePages: string;
  outputPages: string;
  order: string;
  output: string;
  source: string;
  rotate: string;
  final: string;
  fileTooLarge: string;
}

export interface PdfPageOrganizerErrorCopy {
  cancelled: string;
  timeout: string;
  instructions: string;
  output: string;
  file: string;
  fallback: string;
}

type PdfPageOrganizerCopyBundle = {
  ui: PdfPageOrganizerCopy;
  errors: PdfPageOrganizerErrorCopy;
};

const zh: PdfPageOrganizerCopyBundle = {
  ui: {
    choose: "选择 PDF",
    replace: "更换 PDF",
    organize: "整理页面",
    cancel: "取消",
    clear: "清空",
    download: "下载整理 PDF",
    downloaded: "已开始下载",
    inputTitle: "源 PDF 与页面指令",
    inputDescription:
      "按声明顺序重排、删除、复制并旋转页面；未写入指令的页面会被删除。",
    instructions: "页面指令",
    placeholder: "3@90,1-2@180,1",
    instructionsHelp:
      "用英文逗号分隔页或范围；追加 @90、@180 或 @270 旋转，重复声明即可复制，最多输出 2,000 页。",
    empty: "选择一个 PDF 后输入页面指令。",
    privacy:
      "文件、页面指令和结果只保留在当前浏览器内存中，不上传、不记录，也不进入历史或工作区。",
    limits:
      "单文件 25 MiB、最多输出 2,000 页、输出 100 MiB；加密或损坏的 PDF 会被拒绝。",
    resultTitle: "整理结果",
    resultDescription:
      "生成固定名 organized-pages.pdf；修改会使现有数字签名失效。",
    noResult: "整理完成后可在这里下载结果。",
    sourcePages: "源页数",
    outputPages: "输出页数",
    order: "输出页面映射",
    output: "输出",
    source: "源页",
    rotate: "旋转",
    final: "最终",
    fileTooLarge: "PDF 不能超过 25 MiB。",
  },
  errors: {
    cancelled: "PDF 页面整理已取消。",
    timeout: "PDF 页面整理超过 60 秒安全时限。",
    instructions: "页面指令无效、越界或展开后超过 2,000 页。",
    output: "整理结果超过 100 MiB 输出上限。",
    file: "请选择有效、未加密且在资源上限内的 PDF。",
    fallback: "无法整理所选 PDF 页面。",
  },
};

const en: PdfPageOrganizerCopyBundle = {
  ui: {
    choose: "Choose PDF",
    replace: "Replace PDF",
    organize: "Organize pages",
    cancel: "Cancel",
    clear: "Clear",
    download: "Download organized PDF",
    downloaded: "Download started",
    inputTitle: "Source PDF and page instructions",
    inputDescription:
      "Reorder, delete, duplicate, and rotate pages in declared order. Omitted pages are deleted.",
    instructions: "Page instructions",
    placeholder: "3@90,1-2@180,1",
    instructionsHelp:
      "Separate pages or ranges with commas. Add @90, @180, or @270 to rotate; repeat to duplicate. Produces at most 2,000 pages.",
    empty: "Choose one PDF and enter page instructions.",
    privacy:
      "The file, page instructions, and result remain only in browser memory. They are never uploaded, logged, or written to history or the workspace.",
    limits:
      "25 MiB input, 2,000 output pages, and 100 MiB output. Encrypted or malformed PDFs are rejected.",
    resultTitle: "Organization result",
    resultDescription:
      "Produces organized-pages.pdf. Modification invalidates existing digital signatures.",
    noResult: "Organize pages to download the result here.",
    sourcePages: "source pages",
    outputPages: "output pages",
    order: "Output page map",
    output: "Output",
    source: "source",
    rotate: "rotate",
    final: "final",
    fileTooLarge: "The PDF must not exceed 25 MiB.",
  },
  errors: {
    cancelled: "PDF page organization was cancelled.",
    timeout: "PDF page organization exceeded the 60-second safety limit.",
    instructions:
      "The page instructions are invalid, out of range, or expand beyond 2,000 pages.",
    output: "The organized result exceeds the 100 MiB output limit.",
    file: "Choose a valid, unencrypted PDF within the resource limits.",
    fallback: "Could not organize the pages of the selected PDF.",
  },
};

export const pdfPageOrganizerCopyBundle: LocalizedCopy<PdfPageOrganizerCopyBundle> =
  {
    zh,
    en,
  };

export function pdfPageOrganizerCopyFor(locale: Locale): PdfPageOrganizerCopy {
  return localizedCopy(locale, pdfPageOrganizerCopyBundle).ui;
}

export function pdfPageOrganizerErrorCopyFor(
  locale: Locale,
): PdfPageOrganizerErrorCopy {
  return localizedCopy(locale, pdfPageOrganizerCopyBundle).errors;
}
