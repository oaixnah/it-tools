"use client";

import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DataFormatter } from "../data-format/data-formatter";

export function YamlFormatter({ dictionary }: { dictionary: Dictionary }) {
  return (
    <DataFormatter
      sourceFormat="yaml"
      copy={dictionary.yamlFormatter}
      formatNames={dictionary.formats}
    />
  );
}
