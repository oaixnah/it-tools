import type { Locale } from "./config";

export type LocalizedCopy<T> = Readonly<Record<Locale, T>>;

export function localizedCopy<T>(locale: Locale, copies: LocalizedCopy<T>): T {
  return copies[locale];
}

export function formatLocalizedCopy(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/gu, (placeholder, key: string) => {
    const value = values[key];
    return value === undefined ? placeholder : String(value);
  });
}
