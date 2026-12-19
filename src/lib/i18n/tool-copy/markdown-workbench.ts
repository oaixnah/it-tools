import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface MarkdownWorkbenchCopy {
  preview: string;
  convert: string;
  rendered: string;
  outline: string;
  markdown: string;
  html: string;
  markdownToHtml: string;
  htmlToMarkdown: string;
  example: string;
  upload: string;
  clear: string;
  copy: string;
  download: string;
  editHistory: string;
  undo: string;
  redo: string;
  run: string;
  cancel: string;
  updating: string;
  emptyPreview: string;
  emptyOutline: string;
  emptyHtml: string;
  emptyMarkdown: string;
  fileError: string;
  conversionError: string;
  blockedHtml: string;
  blockedMedia: string;
  blockedElements: string;
  uploadMarkdownAria: string;
  uploadHtmlAria: string;
  htmlInputTarget: string;
  markdownInputTarget: string;
}

export interface MarkdownWorkbenchOutputCopy {
  footnoteLabel: string;
  footnoteBackLabel: string;
}

type MarkdownWorkbenchCopyBundle = {
  ui: MarkdownWorkbenchCopy;
  output: MarkdownWorkbenchOutputCopy;
};

const zh: MarkdownWorkbenchCopyBundle = {
  ui: {
    preview: "预览",
    convert: "转换",
    rendered: "渲染结果",
    outline: "目录",
    markdown: "Markdown",
    html: "HTML",
    markdownToHtml: "Markdown → HTML",
    htmlToMarkdown: "HTML → Markdown",
    example: "示例",
    upload: "上传",
    clear: "清空",
    copy: "复制",
    download: "下载",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
    run: "转换为 Markdown",
    cancel: "取消",
    updating: "正在更新安全预览…",
    emptyPreview: "输入 Markdown 后将在这里显示安全预览。",
    emptyOutline: "文档中还没有标题。",
    emptyHtml: "生成的 HTML 源码将在这里显示。",
    emptyMarkdown: "转换后的 Markdown 将在这里显示。",
    fileError: "无法读取该文本文件。",
    conversionError: "转换文档时发生错误。",
    blockedHtml: "原始 HTML 已从渲染结果中移除。",
    blockedMedia: "图片在私密预览中显示为占位符，不会自动联网加载。",
    blockedElements: "不安全或不支持的 HTML 元素已移除。",
    uploadMarkdownAria: "上传 Markdown 文件",
    uploadHtmlAria: "上传 HTML 文件",
    htmlInputTarget: "HTML 输入",
    markdownInputTarget: "Markdown 输入",
  },
  output: {
    footnoteLabel: "脚注",
    footnoteBackLabel: "返回正文",
  },
};

const en: MarkdownWorkbenchCopyBundle = {
  ui: {
    preview: "Preview",
    convert: "Convert",
    rendered: "Rendered",
    outline: "Outline",
    markdown: "Markdown",
    html: "HTML",
    markdownToHtml: "Markdown → HTML",
    htmlToMarkdown: "HTML → Markdown",
    example: "Example",
    upload: "Upload",
    clear: "Clear",
    copy: "Copy",
    download: "Download",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
    run: "Convert to Markdown",
    cancel: "Cancel",
    updating: "Updating safe preview…",
    emptyPreview: "Enter Markdown to see a safe preview.",
    emptyOutline: "No headings in this document.",
    emptyHtml: "Generated HTML source appears here.",
    emptyMarkdown: "Converted Markdown appears here.",
    fileError: "Could not read the text file.",
    conversionError: "Could not convert the document.",
    blockedHtml: "Raw HTML was removed from the rendered output.",
    blockedMedia:
      "Images are placeholders in the private preview and are not fetched.",
    blockedElements: "Unsafe or unsupported HTML elements were removed.",
    uploadMarkdownAria: "Upload Markdown file",
    uploadHtmlAria: "Upload HTML file",
    htmlInputTarget: "HTML input",
    markdownInputTarget: "Markdown input",
  },
  output: {
    footnoteLabel: "Footnotes",
    footnoteBackLabel: "Back to content",
  },
};

export const markdownWorkbenchCopyBundle: LocalizedCopy<MarkdownWorkbenchCopyBundle> =
  {
    zh,
    en,
  };

export function markdownWorkbenchCopyFor(
  locale: Locale,
): MarkdownWorkbenchCopy {
  return localizedCopy(locale, markdownWorkbenchCopyBundle).ui;
}

export function markdownWorkbenchOutputCopyFor(
  locale: Locale,
): MarkdownWorkbenchOutputCopy {
  return localizedCopy(locale, markdownWorkbenchCopyBundle).output;
}
