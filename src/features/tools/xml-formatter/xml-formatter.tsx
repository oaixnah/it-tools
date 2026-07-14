"use client";

import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DataFormatter } from "../data-format/data-formatter";

export function XmlFormatter({ dictionary }: { dictionary: Dictionary }) {
  return (
    <DataFormatter
      sourceFormat="xml"
      copy={dictionary.xmlFormatter}
      formatNames={dictionary.formats}
    />
  );
}
