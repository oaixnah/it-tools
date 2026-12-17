import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export function historyCopy(locale: Locale) {
  return { ...getDictionary(locale).history };
}

export type HistoryCopy = ReturnType<typeof historyCopy>;
