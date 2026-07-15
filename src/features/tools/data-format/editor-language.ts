import { jsonLanguage } from "@codemirror/lang-json";
import { xmlLanguage } from "@codemirror/lang-xml";
import { yamlLanguage } from "@codemirror/lang-yaml";
import { StreamLanguage, type Language } from "@codemirror/language";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import {
  javascript,
  typescript,
} from "@codemirror/legacy-modes/mode/javascript";
import { c, csharp, java } from "@codemirror/legacy-modes/mode/clike";
import { python } from "@codemirror/legacy-modes/mode/python";
import { rust } from "@codemirror/legacy-modes/mode/rust";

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

export function getCodeLanguage(language: string): Language {
  switch (language) {
    case "typescript":
      return StreamLanguage.define(typescript);
    case "javascript":
      return StreamLanguage.define(javascript);
    case "go":
      return StreamLanguage.define(c);
    case "java":
      return StreamLanguage.define(java);
    case "python":
      return StreamLanguage.define(python);
    case "csharp":
      return StreamLanguage.define(csharp);
    case "rust":
      return StreamLanguage.define(rust);
    default:
      return plainTextLanguage;
  }
}
