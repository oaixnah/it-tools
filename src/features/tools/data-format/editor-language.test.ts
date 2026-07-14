import { classHighlighter, highlightTree } from "@lezer/highlight";
import { describe, expect, it } from "vitest";

import type { DataFormat } from "@/lib/tools/data-format/types";
import { getDataFormatLanguage } from "./editor-language";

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
