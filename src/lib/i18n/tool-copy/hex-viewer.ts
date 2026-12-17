import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface HexViewerCopy {
  choose: string;
  selected: string;
  view: string;
  cancel: string;
  clear: string;
  inputTitle: string;
  inputDescription: string;
  privacy: string;
  empty: string;
  offset: string;
  resultTitle: string;
  resultDescription: string;
  address: string;
  hex: string;
  ascii: string;
  tableRegion: string;
  pageMeta: string;
  bytesRead: string;
  first: string;
  previous: string;
  next: string;
  last: string;
  copy: string;
  download: string;
  downloaded: string;
  emptyFile: string;
}

export interface HexViewerErrorCopy {
  cancelled: string;
  offset: string;
  timeout: string;
  worker: string;
  file: string;
  fallback: string;
}

type HexViewerCopyBundle = {
  ui: HexViewerCopy;
  errors: HexViewerErrorCopy;
};

const zh: HexViewerCopyBundle = {
  ui: {
    choose: "选择文件",
    selected: "已选择文件",
    view: "查看页面",
    cancel: "取消",
    clear: "清空",
    inputTitle: "本地二进制文件",
    inputDescription: "每次只读取从指定偏移开始的最多 256 字节。",
    privacy:
      "文件可从兼容工具在当前应用内存中接收；文件和页面内容不上传、不记录、不持久化。",
    empty: "选择文件后查看第一页。",
    offset: "起始偏移（十进制或 0x Hex）",
    resultTitle: "十六进制页面",
    resultDescription: "固定每行 16 字节；不可打印 ASCII 显示为点号。",
    address: "地址",
    hex: "Hex",
    ascii: "ASCII",
    tableRegion: "可滚动十六进制页面数据",
    pageMeta: "页面范围",
    bytesRead: "已读取字节",
    first: "首页",
    previous: "上一页",
    next: "下一页",
    last: "末页",
    copy: "复制当前页",
    download: "下载当前页",
    downloaded: "已开始下载",
    emptyFile: "文件为空，没有可显示的字节。",
  },
  errors: {
    cancelled: "十六进制页面读取已取消。",
    offset: "偏移必须是文件范围内的安全十进制或 0x 十六进制整数。",
    timeout: "页面读取超过 30 秒安全时限。",
    worker: "文件检查组件不可用；请先联网打开并使用一次此工具。",
    file: "无法读取所选文件。",
    fallback: "无法读取该十六进制页面。",
  },
};

const en: HexViewerCopyBundle = {
  ui: {
    choose: "Choose file",
    selected: "Selected file",
    view: "View page",
    cancel: "Cancel",
    clear: "Clear",
    inputTitle: "Local binary file",
    inputDescription:
      "Reads at most 256 bytes starting at the selected offset.",
    privacy:
      "A file can arrive from a compatible tool through current app memory. The file and page content are never uploaded, logged, or persisted.",
    empty: "Choose a file to view its first page.",
    offset: "Start offset (decimal or 0x Hex)",
    resultTitle: "Hex page",
    resultDescription:
      "Fixed at 16 bytes per row; non-printable ASCII is shown as a dot.",
    address: "Address",
    hex: "Hex",
    ascii: "ASCII",
    tableRegion: "Scrollable Hex page data",
    pageMeta: "Page range",
    bytesRead: "Bytes read",
    first: "First page",
    previous: "Previous page",
    next: "Next page",
    last: "Last page",
    copy: "Copy current page",
    download: "Download current page",
    downloaded: "Download started",
    emptyFile: "The file is empty and has no bytes to display.",
  },
  errors: {
    cancelled: "Hex page loading was cancelled.",
    offset:
      "The offset must be a safe decimal or 0x hexadecimal integer within the file range.",
    timeout: "Page loading exceeded the 30-second safety limit.",
    worker:
      "The file inspection component is unavailable. Connect to the internet and open this tool once first.",
    file: "The selected file could not be read.",
    fallback: "Could not read the hex page.",
  },
};

export const hexViewerCopyBundle: LocalizedCopy<HexViewerCopyBundle> = {
  zh,
  en,
};

export function hexViewerCopyFor(locale: Locale): HexViewerCopy {
  return localizedCopy(locale, hexViewerCopyBundle).ui;
}

export function hexViewerErrorCopyFor(locale: Locale): HexViewerErrorCopy {
  return localizedCopy(locale, hexViewerCopyBundle).errors;
}
