import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript as javascriptLanguage } from "@codemirror/lang-javascript";
import { jsonLanguage } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { xmlLanguage } from "@codemirror/lang-xml";
import { yamlLanguage } from "@codemirror/lang-yaml";
import { StreamLanguage, type Language } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { typescript } from "@codemirror/legacy-modes/mode/javascript";
import { c, csharp, java } from "@codemirror/legacy-modes/mode/clike";
import { python } from "@codemirror/legacy-modes/mode/python";
import { rust } from "@codemirror/legacy-modes/mode/rust";
import { standardSQL } from "@codemirror/legacy-modes/mode/sql";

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

export function getCodeLanguage(language: string): Extension {
  switch (language) {
    case "typescript":
      return StreamLanguage.define(typescript);
    case "javascript":
      return javascriptLanguage({ jsx: true });
    case "html":
      return html();
    case "css":
      return css();
    case "markdown":
      return markdown();
    case "sql":
      return StreamLanguage.define(standardSQL);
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
