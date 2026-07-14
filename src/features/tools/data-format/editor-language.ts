import { jsonLanguage } from "@codemirror/lang-json";
import { xmlLanguage } from "@codemirror/lang-xml";
import { yamlLanguage } from "@codemirror/lang-yaml";
import { StreamLanguage, type Language } from "@codemirror/language";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { toml } from "@codemirror/legacy-modes/mode/toml";

import type { DataFormat } from "@/lib/tools/data-format/types";

const propertiesLanguage = StreamLanguage.define(properties);
const plainTextLanguage = StreamLanguage.define({
  token(stream) {
    stream.skipToEnd();
    return null;
  },
});

const dataFormatLanguages: Record<DataFormat, Language> = {
  json: jsonLanguage,
  yaml: yamlLanguage,
  xml: xmlLanguage,
  toml: StreamLanguage.define(toml),
  ini: propertiesLanguage,
  properties: propertiesLanguage,
  csv: plainTextLanguage,
  tsv: plainTextLanguage,
};

export function getDataFormatLanguage(format: DataFormat): Language {
  return dataFormatLanguages[format];
}
