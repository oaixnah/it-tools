"use client";

import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DataFormatter } from "../data-format/data-formatter";

export function PropertiesFormatter({
  dictionary,
}: {
  dictionary: Dictionary;
}) {
  return (
    <DataFormatter
      sourceFormat="properties"
      copy={dictionary.propertiesFormatter}
      formatNames={dictionary.formats}
    />
  );
}
