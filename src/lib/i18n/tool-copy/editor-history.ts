import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface EditorHistoryCopy {
  label: string;
  undo: string;
  redo: string;
}

type EditorHistoryCopyBundle = {
  ui: EditorHistoryCopy;
};

const zh: EditorHistoryCopyBundle = {
  ui: { label: "编辑历史", undo: "撤销", redo: "重做" },
};

const en: EditorHistoryCopyBundle = {
  ui: { label: "Edit history", undo: "Undo", redo: "Redo" },
};

export const editorHistoryCopyBundle: LocalizedCopy<EditorHistoryCopyBundle> = {
  zh,
  en,
};

export function editorHistoryCopyFor(locale: Locale): EditorHistoryCopy {
  return localizedCopy(locale, editorHistoryCopyBundle).ui;
}
