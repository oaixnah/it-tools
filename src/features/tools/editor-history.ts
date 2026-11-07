import type { Locale } from "@/lib/i18n/config";

export interface EditorHistoryControlsCopy {
  label: string;
  undo: string;
  redo: string;
}

export function getEditorHistoryControls(
  locale: Locale,
): EditorHistoryControlsCopy {
  return locale === "zh"
    ? { label: "编辑历史", undo: "撤销", redo: "重做" }
    : { label: "Edit history", undo: "Undo", redo: "Redo" };
}
