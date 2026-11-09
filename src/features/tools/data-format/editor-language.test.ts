import { jsonLanguage } from "@codemirror/lang-json";
import { xmlLanguage } from "@codemirror/lang-xml";
import { classHighlighter, highlightTree } from "@lezer/highlight";
import { describe, expect, it } from "vitest";

import type { DataFormat } from "@/lib/tools/data-format/types";
import {
  getCodeLanguage,
  getDataFormatLanguage,
  type CodeLanguage,
} from "./editor-language";

const samples: Record<DataFormat, string> = {
  json: '{"name":"IT Tools","enabled":true,"count":2}',
  yaml: "name: IT Tools\nenabled: true\ncount: 2\n",
  xml: '<tool enabled="true"><name>IT Tools</name></tool>',
  toml: 'name = "IT Tools"\nenabled = true\ncount = 2\n',
  ini: "[tool]\nname = IT Tools\nenabled = true\n",
  properties: "# Tool settings\nname = IT Tools\nenabled = true\n",
  csv: "name,enabled,count\nIT Tools,true,2\n",
  tsv: "name\tenabled\tcount\nIT Tools\ttrue\t2\n",
};

describe("data format editor languages", () => {
  it.each(Object.entries(samples) as [DataFormat, string][])(
    "highlights representative %s input",
    (format, source) => {
      const language = getDataFormatLanguage(format);
      const classes = new Set<string>();

      highlightTree(
        language.parser.parse(source),
        classHighlighter,
        (_from, _to, tokenClasses) => {
          for (const tokenClass of tokenClasses.split(" ")) {
            classes.add(tokenClass);
          }
        },
      );

      if (format === "csv" || format === "tsv") {
        expect(classes.size).toBe(0);
      } else {
        expect(classes.size).toBeGreaterThan(0);
      }
    },
  );

  it("keeps malformed JSON highlightable without throwing", () => {
    const language = getDataFormatLanguage("json");
    const highlighted: string[] = [];

    expect(() =>
      highlightTree(
        language.parser.parse('{"broken":}'),
        classHighlighter,
        (_from, _to, classes) => highlighted.push(classes),
      ),
    ).not.toThrow();
    expect(highlighted).not.toHaveLength(0);
  });
});

describe("shared code editor languages", () => {
  it("keeps cached language extensions and supports XML", () => {
    const languages = [
      "plain-text",
      "text",
      "typescript",
      "javascript",
      "json",
      "xml",
      "html",
      "css",
      "markdown",
      "sql",
      "go",
      "java",
      "python",
      "csharp",
      "rust",
    ] as const satisfies readonly CodeLanguage[];

    for (const language of languages) {
      expect(getCodeLanguage(language)).toBe(getCodeLanguage(language));
    }

    expect(getCodeLanguage("json")).toBe(jsonLanguage);
    expect(getCodeLanguage("xml")).toBe(xmlLanguage);
    expect(getCodeLanguage("text")).toBe(getCodeLanguage("plain-text"));

    const classes = new Set<string>();
    highlightTree(
      xmlLanguage.parser.parse(
        '<tool enabled="true"><name>IT Tools</name></tool>',
      ),
      classHighlighter,
      (_from, _to, tokenClasses) => {
        for (const tokenClass of tokenClasses.split(" ")) {
          classes.add(tokenClass);
        }
      },
    );
    expect(classes.size).toBeGreaterThan(0);
  });
});
