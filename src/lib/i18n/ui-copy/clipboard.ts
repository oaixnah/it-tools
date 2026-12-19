import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ClipboardCopy {
  copied: string;
  copyFailed: string;
}

type ClipboardCopyBundle = {
  ui: ClipboardCopy;
};

const zh: ClipboardCopyBundle = {
  ui: {
    copied: "已复制到剪贴板",
    copyFailed: "复制失败，请手动复制",
  },
};

const en: ClipboardCopyBundle = {
  ui: {
    copied: "Copied to clipboard",
    copyFailed: "Could not copy. Please copy manually.",
  },
};

export const clipboardCopyBundle: LocalizedCopy<ClipboardCopyBundle> = {
  zh,
  en,
};

export function clipboardCopyFor(locale: Locale): ClipboardCopy {
  return localizedCopy(locale, clipboardCopyBundle).ui;
}
