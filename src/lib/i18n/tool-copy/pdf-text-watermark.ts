import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PdfTextWatermarkCopy {
  choose: string;
  replace: string;
  apply: string;
  cancel: string;
  reset: string;
  download: string;
  downloaded: string;
  inputTitle: string;
  inputDescription: string;
  text: string;
  textHelp: string;
  size: string;
  opacity: string;
  color: string;
  rotation: string;
  empty: string;
  privacy: string;
  limits: string;
  resultTitle: string;
  resultDescription: string;
  noResult: string;
  pages: string;
  fileTooLarge: string;
}

export interface PdfTextWatermarkErrorCopy {
  timeout: string;
  text: string;
  style: string;
  output: string;
  file: string;
  fallback: string;
}

type PdfTextWatermarkCopyBundle = {
  ui: PdfTextWatermarkCopy;
  errors: PdfTextWatermarkErrorCopy;
};

const zh: PdfTextWatermarkCopyBundle = {
  ui: {
    choose: "选择 PDF",
    replace: "更换 PDF",
    apply: "添加文字水印",
    cancel: "取消",
    reset: "重置",
    download: "下载水印 PDF",
    downloaded: "已开始下载",
    inputTitle: "源 PDF 与水印",
    inputDescription: "使用 Helvetica 在每一页中央添加受控文字水印。",
    text: "水印文字",
    textHelp: "1–120 个可打印 ASCII 字符；首版不支持中文或其他 Unicode 字体。",
    size: "字号",
    opacity: "不透明度",
    color: "颜色（六位 HEX）",
    rotation: "旋转角度",
    empty: "选择一个 PDF 并设置水印。",
    privacy:
      "PDF、水印文字和结果只保留在当前应用内存中；结果可发送到兼容 PDF 工具，不上传、不记录、不持久化。",
    limits:
      "25 MiB、2,000 页、100 MiB 输出和 60 秒；写入会使现有数字签名失效。",
    resultTitle: "水印结果",
    resultDescription: "全部页面使用同一居中水印，固定输出 watermarked.pdf。",
    noResult: "添加水印后可在这里下载。",
    pages: "页",
    fileTooLarge: "PDF 不能超过 25 MiB。",
  },
  errors: {
    timeout: "PDF 水印写入超过 60 秒安全时限。",
    text: "水印必须是 1–120 个可打印 ASCII 字符。",
    style: "请选择受支持的字号、不透明度、六位 HEX 颜色和角度。",
    output: "水印结果超过 100 MiB 输出上限。",
    file: "请选择有效、未加密且在资源上限内的 PDF。",
    fallback: "无法向所选 PDF 添加文字水印。",
  },
};

const en: PdfTextWatermarkCopyBundle = {
  ui: {
    choose: "Choose PDF",
    replace: "Replace PDF",
    apply: "Add text watermark",
    cancel: "Cancel",
    reset: "Reset",
    download: "Download watermarked PDF",
    downloaded: "Download started",
    inputTitle: "Source PDF and watermark",
    inputDescription:
      "Add a controlled Helvetica text watermark to the center of every page.",
    text: "Watermark text",
    textHelp:
      "1–120 printable ASCII characters. Unicode fonts are not supported in this version.",
    size: "Font size",
    opacity: "Opacity",
    color: "Color (six-digit HEX)",
    rotation: "Rotation",
    empty: "Choose one PDF and configure the watermark.",
    privacy:
      "The PDF, watermark text, and result stay only in current app memory. The result can be sent to compatible PDF tools and is never uploaded, logged, or persisted.",
    limits:
      "25 MiB, 2,000 pages, 100 MiB output, and 60 seconds. Writing invalidates existing digital signatures.",
    resultTitle: "Watermark result",
    resultDescription:
      "Every page receives the same centered watermark. Produces watermarked.pdf.",
    noResult: "Add the watermark to download the result here.",
    pages: "pages",
    fileTooLarge: "The PDF must not exceed 25 MiB.",
  },
  errors: {
    timeout: "PDF watermark writing exceeded the 60-second safety limit.",
    text: "The watermark must be 1–120 printable ASCII characters.",
    style:
      "Choose a supported font size, opacity, six-digit HEX color, and rotation.",
    output: "The watermark result exceeded the 100 MiB output limit.",
    file: "Choose a valid, unencrypted PDF within the resource limits.",
    fallback: "Could not add the text watermark to the selected PDF.",
  },
};

export const pdfTextWatermarkCopyBundle: LocalizedCopy<PdfTextWatermarkCopyBundle> =
  {
    zh,
    en,
  };

export function pdfTextWatermarkCopyFor(locale: Locale): PdfTextWatermarkCopy {
  return localizedCopy(locale, pdfTextWatermarkCopyBundle).ui;
}

export function pdfTextWatermarkErrorCopyFor(
  locale: Locale,
): PdfTextWatermarkErrorCopy {
  return localizedCopy(locale, pdfTextWatermarkCopyBundle).errors;
}
