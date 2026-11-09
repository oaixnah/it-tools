"use client";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DataFormatter } from "../data-format/data-formatter";

export function TomlFormatter({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  return (
    <DataFormatter
      sourceFormat="toml"
      locale={locale}
      copy={dictionary.tomlFormatter}
      formatNames={dictionary.formats}
    />
  );
}
