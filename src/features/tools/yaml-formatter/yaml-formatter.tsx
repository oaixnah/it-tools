"use client";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DataFormatter } from "../data-format/data-formatter";

export function YamlFormatter({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  return (
    <DataFormatter
      sourceFormat="yaml"
      locale={locale}
      copy={dictionary.yamlFormatter}
      formatNames={dictionary.formats}
    />
  );
}
