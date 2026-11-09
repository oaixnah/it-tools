"use client";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DataFormatter } from "../data-format/data-formatter";

export function XmlFormatter({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  return (
    <DataFormatter
      sourceFormat="xml"
      locale={locale}
      copy={dictionary.xmlFormatter}
      formatNames={dictionary.formats}
    />
  );
}
