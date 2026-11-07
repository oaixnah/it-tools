"use client";

import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DataFormatter } from "../data-format/data-formatter";

export function IniFormatter({ dictionary }: { dictionary: Dictionary }) {
  return (
    <DataFormatter
      sourceFormat="ini"
      copy={dictionary.iniFormatter}
      formatNames={dictionary.formats}
    />
  );
}
