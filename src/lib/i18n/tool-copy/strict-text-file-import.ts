import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface StrictTextFileImportCopy {
  close: string;
  overwriteTitle: string;
  overwriteDescription: string;
  cancel: string;
  replaceField: string;
}

export interface StrictTextFileImportErrorCopy {
  tooManyFiles: string;
  unsupportedFile: string;
  fileTooLarge: string;
  invalidUtf8: string;
  binaryText: string;
  readFailed: string;
}

type StrictTextFileImportCopyBundle = {
  ui: StrictTextFileImportCopy;
  errors: StrictTextFileImportErrorCopy;
};

const zh: StrictTextFileImportCopyBundle = {
  ui: {
    close: "关闭",
    overwriteTitle: "覆盖“{target}”？",
    overwriteDescription: "导入会替换此字段当前的非空内容。其他输入不会改变。",
    cancel: "取消",
    replaceField: "覆盖字段",
  },
  errors: {
    tooManyFiles: "一次只能导入一个文件。",
    unsupportedFile: "请选择此输入支持的文件类型。",
    fileTooLarge: "文本文件不能超过 5 MiB。",
    invalidUtf8: "文件不是有效的 UTF-8 文本。",
    binaryText: "文件疑似包含二进制数据。",
    readFailed: "无法读取该文本文件。",
  },
};

const en: StrictTextFileImportCopyBundle = {
  ui: {
    close: "Close",
    overwriteTitle: "Replace “{target}”?",
    overwriteDescription:
      "Importing replaces the current non-empty content in this field. Other inputs stay unchanged.",
    cancel: "Cancel",
    replaceField: "Replace field",
  },
  errors: {
    tooManyFiles: "Import one file at a time.",
    unsupportedFile: "Choose a file type supported by this input.",
    fileTooLarge: "The text file must not exceed 5 MiB.",
    invalidUtf8: "The file is not valid UTF-8 text.",
    binaryText: "The file appears to contain binary data.",
    readFailed: "The text file could not be read.",
  },
};

export const strictTextFileImportCopyBundle: LocalizedCopy<StrictTextFileImportCopyBundle> =
  {
    zh,
    en,
  };

export function strictTextFileImportCopyFor(
  locale: Locale,
): StrictTextFileImportCopy {
  return localizedCopy(locale, strictTextFileImportCopyBundle).ui;
}

export function strictTextFileImportErrorCopyFor(
  locale: Locale,
): StrictTextFileImportErrorCopy {
  return localizedCopy(locale, strictTextFileImportCopyBundle).errors;
}
