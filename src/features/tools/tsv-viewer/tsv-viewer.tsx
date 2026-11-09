"use client";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DelimitedDataTool } from "../delimited-data/delimited-data-tool";

export function TsvViewer({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  return (
    <DelimitedDataTool
      locale={locale}
      format="tsv"
      copy={dictionary.tsvViewer}
      formatNames={dictionary.formats}
    />
  );
}
