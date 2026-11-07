"use client";

import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DelimitedDataTool } from "../delimited-data/delimited-data-tool";

export function CsvViewer({ dictionary }: { dictionary: Dictionary }) {
  return (
    <DelimitedDataTool
      format="csv"
      copy={dictionary.csvViewer}
      formatNames={dictionary.formats}
    />
  );
}
