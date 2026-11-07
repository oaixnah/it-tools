"use client";

import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DataFormatter } from "../data-format/data-formatter";

export function TomlFormatter({ dictionary }: { dictionary: Dictionary }) {
  return (
    <DataFormatter
      sourceFormat="toml"
      copy={dictionary.tomlFormatter}
      formatNames={dictionary.formats}
    />
  );
}
