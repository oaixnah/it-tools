import type { Locale } from "@/lib/i18n/config";
import {
  editorHistoryCopyFor,
  type EditorHistoryCopy,
} from "@/lib/i18n/tool-copy/editor-history";

export type EditorHistoryControlsCopy = EditorHistoryCopy;

export function getEditorHistoryControls(
  locale: Locale,
): EditorHistoryControlsCopy {
  return editorHistoryCopyFor(locale);
}
