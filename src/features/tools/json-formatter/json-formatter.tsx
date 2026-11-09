"use client";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type {
  DataTransformInput,
  DataTransformOutput,
} from "@/lib/tools/data-format/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { DataFormatter } from "../data-format/data-formatter";

export function JsonFormatter({
  locale,
  dictionary,
  executor,
}: {
  locale: Locale;
  dictionary: Dictionary;
  executor?: ToolExecutor<DataTransformInput, DataTransformOutput>;
}) {
  return (
    <DataFormatter
      sourceFormat="json"
      locale={locale}
      copy={dictionary.jsonFormatter}
      jsonExplorerCopy={dictionary.jsonFormatter}
      formatNames={dictionary.formats}
      executor={executor}
    />
  );
}
