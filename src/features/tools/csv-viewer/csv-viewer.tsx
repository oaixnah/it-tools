"use client";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DelimitedDataTool } from "../delimited-data/delimited-data-tool";

export function CsvViewer({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  return (
    <DelimitedDataTool
      locale={locale}
      format="csv"
      copy={dictionary.csvViewer}
      formatNames={dictionary.formats}
    />
  );
}
