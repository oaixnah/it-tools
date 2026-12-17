import type { Locale } from "@/lib/i18n/config";
import { historyActionDictionaries } from "@/lib/i18n/dictionaries/workspace";

const zhHistoryActions = historyActionDictionaries.zh;
const enHistoryActions = historyActionDictionaries.en;

export const historyActionLabels: Record<
  string,
  Record<Locale, string>
> = Object.fromEntries(
  Object.keys(zhHistoryActions).map((action) => [
    action,
    { zh: zhHistoryActions[action], en: enHistoryActions[action] },
  ]),
);

export function humanizeHistoryAction(action: string) {
  const text = action.replace(/[-_]+/gu, " ").trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : action;
}

export function getHistoryActionLabel(action: string, locale: Locale) {
  return historyActionLabels[action]?.[locale] ?? humanizeHistoryAction(action);
}
