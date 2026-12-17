import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface TextToolSharedCopy {
  input: string;
  output: string;
  example: string;
  upload: string;
  clear: string;
  copy: string;
  download: string;
  downloaded: string;
  processing: string;
  empty: string;
  fileError: string;
  failed: string;
  limitExceeded: string;
  cancelled: string;
  binaryInput: string;
  filterRequired: string;
  searchRequired: string;
  prefixRequired: string;
  integerRequired: string;
}

type TextToolSharedCopyBundle = {
  ui: TextToolSharedCopy;
};

const zh: TextToolSharedCopyBundle = {
  ui: {
    input: "输入",
    output: "输出",
    example: "示例",
    upload: "上传文本文件",
    clear: "清空",
    copy: "复制",
    download: "下载",
    downloaded: "已开始下载",
    processing: "实时处理中…",
    empty: "输入文本后将在这里实时显示结果。",
    fileError: "无法读取该文本文件。",
    failed: "处理文本时发生错误。",
    limitExceeded: "文本输入不能超过 5 MiB。",
    cancelled: "处理已取消。",
    binaryInput: "输入疑似包含二进制数据。",
    filterRequired: "请输入筛选文本。",
    searchRequired: "请输入查找文本。",
    prefixRequired: "请输入前缀或后缀。",
    integerRequired: "起始编号必须是整数。",
  },
};

const en: TextToolSharedCopyBundle = {
  ui: {
    input: "Input",
    output: "Output",
    example: "Example",
    upload: "Upload text file",
    clear: "Clear",
    copy: "Copy",
    download: "Download",
    downloaded: "Download started",
    processing: "Updating…",
    empty: "Enter text to see the result update here.",
    fileError: "This text file could not be read.",
    failed: "Something went wrong while processing the text.",
    limitExceeded: "Text input is limited to 5 MiB.",
    cancelled: "Processing was cancelled.",
    binaryInput: "The input appears to contain binary data.",
    filterRequired: "Enter filter text.",
    searchRequired: "Enter search text.",
    prefixRequired: "Enter a prefix or suffix.",
    integerRequired: "Starting number must be an integer.",
  },
};

export const textToolSharedCopyBundle: LocalizedCopy<TextToolSharedCopyBundle> =
  {
    zh,
    en,
  };

export function textToolSharedCopyFor(locale: Locale): TextToolSharedCopy {
  return localizedCopy(locale, textToolSharedCopyBundle).ui;
}
