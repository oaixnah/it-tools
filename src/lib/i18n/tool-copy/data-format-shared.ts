import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface DataFormatSharedCopy {
  close: string;
}

type DataFormatSharedCopyBundle = {
  ui: DataFormatSharedCopy;
};

const zh: DataFormatSharedCopyBundle = {
  ui: { close: "关闭" },
};

const en: DataFormatSharedCopyBundle = {
  ui: { close: "Close" },
};

export const dataFormatSharedCopyBundle: LocalizedCopy<DataFormatSharedCopyBundle> =
  {
    zh,
    en,
  };

export function dataFormatSharedCopyFor(locale: Locale): DataFormatSharedCopy {
  return localizedCopy(locale, dataFormatSharedCopyBundle).ui;
}
