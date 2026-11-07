"use client";

import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DelimitedDataTool } from "../delimited-data/delimited-data-tool";

export function TsvViewer({ dictionary }: { dictionary: Dictionary }) {
  return (
    <DelimitedDataTool
      format="tsv"
      copy={dictionary.tsvViewer}
      formatNames={dictionary.formats}
    />
  );
}
