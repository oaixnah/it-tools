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

const codeLanguages = {
  "plain-text": plainTextLanguage,
  text: plainTextLanguage,
  typescript: StreamLanguage.define(typescript),
  javascript: javascriptLanguage({ jsx: true }),
  json: jsonLanguage,
  xml: xmlLanguage,
  html: html(),
  css: css(),
  markdown: markdown(),
  sql: StreamLanguage.define(standardSQL),
  go: StreamLanguage.define(c),
  java: StreamLanguage.define(java),
  python: StreamLanguage.define(python),
  csharp: StreamLanguage.define(csharp),
  rust: StreamLanguage.define(rust),
} satisfies Record<string, Extension>;

export type CodeLanguage = keyof typeof codeLanguages;

export function getCodeLanguage(language: CodeLanguage): Extension {
  return codeLanguages[language];
}
