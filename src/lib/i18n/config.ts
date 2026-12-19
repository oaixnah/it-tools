export const locales = ["zh", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "zh";
export const localeCookieName = "it-tools-locale";
export const localeRoutePaths = {
  zh: "/zh",
  en: "/en",
} as const satisfies Record<Locale, string>;

export function isLocale(value: string): value is Locale {
  return locales.includes(value as Locale);
}
