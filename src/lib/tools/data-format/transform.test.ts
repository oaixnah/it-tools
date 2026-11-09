import { describe, expect, it } from "vitest";

import { maxTextInputBytes } from "@/lib/tools/text/types";
import { dataFormatExamples } from "./examples";
import type { DataTransformInput } from "./types";
import type { DataFormat } from "./types";
import { transformData } from "./transform";

function execute(input: DataTransformInput) {
  const result = transformData(input);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("transformData", () => {
  it("formats and minifies JSON", () => {
    expect(
      execute({
        text: '{"name":"IT Tools","zero":0}',
        sourceFormat: "json",
        operation: "format",
      }).text,
    ).toBe('{\n  "name": "IT Tools",\n  "zero": 0\n}');

    expect(
      execute({
        text: '{\n  "unicode": "你好 👋"\n}',
        sourceFormat: "json",
        operation: "minify",
      }).text,
    ).toBe('{"unicode":"你好 👋"}');
  });

  it("recursively sorts JSON object keys without reordering arrays", () => {
    const output = execute({
      text: '{"z":0,"items":[{"b":2,"a":1},"keep"],"a":{"文":1,"a":2},"empty":{},"value":null}',
      sourceFormat: "json",
      operation: "sort",
    });

    expect(output.text).toBe(
      '{\n  "a": {\n    "a": 2,\n    "文": 1\n  },\n  "empty": {},\n  "items": [\n    {\n      "a": 1,\n      "b": 2\n    },\n    "keep"\n  ],\n  "value": null,\n  "z": 0\n}',
    );
    expect(
      execute({
        text: '"scalar"',
        sourceFormat: "json",
        operation: "sort",
      }).text,
    ).toBe('"scalar"');
  });

  it("repairs common JSON-like syntax and formats valid JSON", () => {
    const repaired = execute({
      text: "{name: 'IT Tools', active: true, // keep enabled\n tags: ['本地', 'fast',],}",
      sourceFormat: "json",
      operation: "repair",
    });
    expect(JSON.parse(repaired.text ?? "")).toEqual({
      name: "IT Tools",
      active: true,
      tags: ["本地", "fast"],
    });
    expect(repaired.text).toContain('\n  "name": "IT Tools"');

    expect(
      execute({
        text: '{"valid":true}',
        sourceFormat: "json",
        operation: "repair",
      }).text,
    ).toBe('{\n  "valid": true\n}');
  });

  it("reports repair failures and rejects JSON-only operations for other formats", () => {
    const irreparable = transformData({
      text: '{"a": } trailing nonsense',
      sourceFormat: "json",
      operation: "repair",
    });
    expect(irreparable.ok).toBe(false);
    if (!irreparable.ok) {
      expect(irreparable.error.code).toBe("INVALID_INPUT");
      expect(irreparable.error.location).toEqual({ line: 1, column: 9 });
    }

    for (const operation of ["sort", "repair"] as const) {
      const unsupported = transformData({
        text: "name: IT Tools\n",
        sourceFormat: "yaml",
        operation,
      });
      expect(unsupported.ok).toBe(false);
      if (!unsupported.ok) {
        expect(unsupported.error.code).toBe("UNSUPPORTED_VALUE");
      }
    }

    const empty = transformData({
      text: "  ",
      sourceFormat: "json",
      operation: "repair",
    });
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.error.code).toBe("EMPTY_INPUT");
  });

  it("repairs large JSON-like inputs", () => {
    const rows = Array.from(
      { length: 2_000 },
      (_, index) => `{index:${index},label:'row-${index}',}`,
    );
    const output = execute({
      text: `[${rows.join(",")}]`,
      sourceFormat: "json",
      operation: "repair",
    });
    expect(JSON.parse(output.text ?? "")).toHaveLength(2_000);
  });

  it("inspects JSON and returns the structured value represented by its text", () => {
    const output = execute({
      text: '{"nested":{"enabled":true},"items":[1,null]}',
      sourceFormat: "json",
      operation: "inspect",
    });

    expect(output.text).toBe(
      '{\n  "nested": {\n    "enabled": true\n  },\n  "items": [\n    1,\n    null\n  ]\n}',
    );
    expect(output.jsonValue).toEqual({
      nested: { enabled: true },
      items: [1, null],
    });
    expect(
      execute({
        text: '"scalar"',
        sourceFormat: "json",
        operation: "inspect",
      }).jsonValue,
    ).toBe("scalar");
  });

  it("queries JSONPath properties, indexes, wildcards, recursion, slices, and Unicode keys", () => {
    const text = JSON.stringify({
      store: {
        books: [
          { title: "A", price: 1 },
          { title: "B", price: 2 },
        ],
      },
      你好: { 值: 7 },
    });

    const query = (queryExpression: string) =>
      execute({
        text,
        sourceFormat: "json",
        operation: "query",
        queryExpression,
      });

    expect(query("$.store.books[0].title").jsonValue).toEqual(["A"]);
    expect(query("$.store.books[*].title").jsonValue).toEqual(["A", "B"]);
    expect(query("$..title").jsonValue).toEqual(["A", "B"]);
    expect(query("$.store.books[0:1]").jsonValue).toEqual([
      { title: "A", price: 1 },
    ]);
    expect(query("$['你好']['值']").jsonValue).toEqual([7]);
    expect(query("$.missing").jsonValue).toEqual([]);

    const root = query("$");
    expect(root.jsonValue).toEqual([JSON.parse(text)]);
    expect(root.fileName).toBe("query-result.json");
    expect(root.text).toBe(JSON.stringify([JSON.parse(text)], null, 2));
  });

  it("rejects empty, malformed, unsupported, and evaluated JSONPath expressions", () => {
    for (const queryExpression of [
      "",
      "store.books",
      "$[",
      "$.store.books[0,1]",
      "$.store.books[0:2:0]",
      "$.store.books[?(@.price > 1)]",
    ]) {
      const result = transformData({
        text: '{"store":{"books":[]}}',
        sourceFormat: "json",
        operation: "query",
        queryExpression,
      });
      expect(result.ok, queryExpression).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("INVALID_EXPRESSION");
    }

    for (const operation of ["inspect", "query"] as const) {
      const result = transformData({
        text: "name: IT Tools\n",
        sourceFormat: "yaml",
        operation,
        queryExpression: "$",
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("UNSUPPORTED_VALUE");
    }
  });

  it("queries large JSON inputs without unwrapping results", () => {
    const rows = Array.from({ length: 2_000 }, (_, index) => ({
      index,
      label: `row-${index}`,
    }));
    const output = execute({
      text: JSON.stringify({ rows }),
      sourceFormat: "json",
      operation: "query",
      queryExpression: "$.rows[*].label",
    });
    expect(output.jsonValue).toHaveLength(2_000);
    expect((output.jsonValue as string[])[1_999]).toBe("row-1999");
  });

  it("formats YAML 1.2 and converts it to JSON", () => {
    expect(
      execute({
        text: "name: IT Tools\nenabled: true\n",
        sourceFormat: "yaml",
        operation: "format",
      }).text,
    ).toBe("name: IT Tools\nenabled: true\n");

    const output = execute({
      text: "name: IT Tools\nitems:\n  - one\n  - two\n",
      sourceFormat: "yaml",
      targetFormat: "json",
      operation: "convert",
    });
    expect(JSON.parse(output.text ?? "")).toEqual({
      name: "IT Tools",
      items: ["one", "two"],
    });
  });

  it("rejects duplicate YAML keys and excessive aliases", () => {
    const duplicate = transformData({
      text: "name: one\nname: two\n",
      sourceFormat: "yaml",
      operation: "validate",
    });
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) {
      expect(duplicate.error.code).toBe("INVALID_INPUT");
      expect(duplicate.error.location?.line).toBe(2);
    }

    const aliases = transformData({
      text: `base: &base { value: 1 }\nitems: [${Array.from({ length: 101 }, () => "*base").join(", ")}]`,
      sourceFormat: "yaml",
      operation: "validate",
    });
    expect(aliases.ok).toBe(false);
  });

  it("maps XML attributes, text, and repeated elements to JSON", () => {
    const output = execute({
      text: '<root id="7"><item>A</item><item>B</item><mixed lang="en">hello</mixed></root>',
      sourceFormat: "xml",
      targetFormat: "json",
      operation: "convert",
    });

    expect(JSON.parse(output.text ?? "")).toEqual({
      root: {
        item: ["A", "B"],
        mixed: { "#text": "hello", "@_lang": "en" },
        "@_id": "7",
      },
    });
  });

  it("formats XML and rejects DTD or malformed input", () => {
    const formatted = execute({
      text: "<root><item>one</item></root>",
      sourceFormat: "xml",
      operation: "format",
    });
    expect(formatted.text).toBe("<root>\n  <item>one</item>\n</root>\n");

    const unsafe = transformData({
      text: '<!DOCTYPE root [<!ENTITY x "value">]><root>&x;</root>',
      sourceFormat: "xml",
      operation: "validate",
    });
    expect(unsafe.ok).toBe(false);
    if (!unsafe.ok) {
      expect(unsafe.error.code).toBe("INVALID_INPUT");
      expect(unsafe.error.location).toEqual({ line: 1, column: 1 });
    }

    const malformed = transformData({
      text: "<root><item></root>",
      sourceFormat: "xml",
      operation: "validate",
    });
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) expect(malformed.error.location).toBeDefined();
  });

  it("decodes XML entities and character references exactly once", () => {
    const formatted = execute({
      text: "<root>Tom &amp; Jerry &#65;&#x42;</root>",
      sourceFormat: "xml",
      operation: "format",
    });
    expect(formatted.text).toBe("<root>Tom &amp; Jerry AB</root>\n");

    const converted = execute({
      text: '<root name="A&amp;B">Tom &lt; Jerry &quot;x&quot;</root>',
      sourceFormat: "xml",
      targetFormat: "json",
      operation: "convert",
    });
    expect(JSON.parse(converted.text ?? "")).toEqual({
      root: {
        "@_name": "A&B",
        "#text": 'Tom < Jerry "x"',
      },
    });
  });

  it("uses an existing XML root or wraps JSON values predictably", () => {
    expect(
      execute({
        text: '{"person":{"@_id":"7","name":"Ada"}}',
        sourceFormat: "json",
        targetFormat: "xml",
        operation: "convert",
      }).text,
    ).toContain('<person id="7">');

    expect(
      execute({
        text: '["one","two"]',
        sourceFormat: "json",
        targetFormat: "xml",
        operation: "convert",
      }).text,
    ).toBe("<root>\n  <item>one</item>\n  <item>two</item>\n</root>\n");
  });

  it("formats TOML and normalizes dates when converting to JSON", () => {
    const formatted = execute({
      text: 'name="IT Tools"\n[nested]\nenabled=true\n',
      sourceFormat: "toml",
      operation: "format",
    });
    expect(formatted.text).toContain('name = "IT Tools"');
    expect(formatted.text).toContain("[nested]");

    const converted = execute({
      text: "when = 2026-07-14T10:30:00Z\n",
      sourceFormat: "toml",
      targetFormat: "json",
      operation: "convert",
    });
    expect(JSON.parse(converted.text ?? "")).toEqual({
      when: "2026-07-14T10:30:00.000Z",
    });
  });

  it("rejects JSON values that TOML cannot represent", () => {
    for (const text of ["[1, 2]", '{"value":null}']) {
      const result = transformData({
        text,
        sourceFormat: "json",
        targetFormat: "toml",
        operation: "convert",
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("UNSUPPORTED_VALUE");
    }
  });

  it("converts JSON to YAML and TOML", () => {
    const yaml = execute({
      text: '{"name":"IT Tools","items":[1,2]}',
      sourceFormat: "json",
      targetFormat: "yaml",
      operation: "convert",
    });
    expect(yaml.text).toContain("name: IT Tools");

    const toml = execute({
      text: '{"name":"IT Tools","nested":{"enabled":true}}',
      sourceFormat: "json",
      targetFormat: "toml",
      operation: "convert",
    });
    expect(toml.text).toContain("[nested]");
  });

  it("validates without returning replacement text", () => {
    expect(
      execute({
        text: '{"ok":true}',
        sourceFormat: "json",
        operation: "validate",
      }),
    ).toEqual({
      format: "json",
      fileName: "formatted.json",
      mimeType: "application/json",
      text: undefined,
    });
  });

  it("reports empty and malformed input with structured errors", () => {
    const empty = transformData({
      text: "  \n",
      sourceFormat: "json",
      operation: "format",
    });
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.error.code).toBe("EMPTY_INPUT");

    const malformed = transformData({
      text: '{"name":}',
      sourceFormat: "json",
      operation: "format",
    });
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      expect(malformed.error.code).toBe("INVALID_INPUT");
      expect(malformed.error.location).toBeDefined();
    }
  });

  it("handles large nested input", () => {
    const value = Array.from({ length: 25_000 }, (_, index) => ({
      index,
      label: `item-${index}`,
    }));
    const output = execute({
      text: JSON.stringify(value),
      sourceFormat: "json",
      operation: "minify",
    });
    expect(JSON.parse(output.text ?? "")).toHaveLength(25_000);
  });

  it("converts between every pair of supported formats", () => {
    const formats: DataFormat[] = [
      "json",
      "yaml",
      "xml",
      "toml",
      "ini",
      "properties",
    ];

    for (const sourceFormat of formats) {
      for (const targetFormat of formats) {
        if (sourceFormat === targetFormat) continue;
        const output = execute({
          text: dataFormatExamples[sourceFormat],
          sourceFormat,
          targetFormat,
          operation: "convert",
        });
        expect(output.format).toBe(targetFormat);
        expect(output.text, `${sourceFormat} -> ${targetFormat}`).not.toBe("");
      }
    }
  });

  it("converts tabular JSON to CSV and TSV", () => {
    const text = '[{"name":"Ada","code":"001"},{"name":"Lin","code":"002"}]';

    expect(
      execute({
        text,
        sourceFormat: "json",
        targetFormat: "csv",
        operation: "convert",
      }).text,
    ).toBe("name,code\nAda,001\nLin,002\n");
    expect(
      execute({
        text,
        sourceFormat: "json",
        targetFormat: "tsv",
        operation: "convert",
      }).text,
    ).toBe("name\tcode\nAda\t001\nLin\t002\n");
  });

  it("rejects direct delimited conversion from non-JSON formats", () => {
    const result = transformData({
      text: "name: Ada\n",
      sourceFormat: "yaml",
      targetFormat: "csv",
      operation: "convert",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("UNSUPPORTED_VALUE");
  });

  it("validates every built-in example", () => {
    for (const [sourceFormat, text] of Object.entries(dataFormatExamples) as [
      DataFormat,
      string,
    ][]) {
      const result = transformData({
        text,
        sourceFormat,
        operation: "validate",
      });
      expect(result.ok, sourceFormat).toBe(true);
    }
  });

  it("formats INI while preserving comments and blank lines", () => {
    const output = execute({
      text: "; keep this\r\nroot: value\r\n\r\n[ server ]\r\n# keep that\r\nhost= localhost\r\n",
      sourceFormat: "ini",
      operation: "format",
    });

    expect(output).toMatchObject({
      format: "ini",
      fileName: "formatted.ini",
      mimeType: "text/plain",
    });
    expect(output.text).toBe(
      "; keep this\nroot = value\n\n[server]\n# keep that\nhost = localhost\n",
    );
  });

  it("parses INI root values and repeated sections as strings", () => {
    const output = execute({
      text: "count = 001\nenabled = true\n[server]\nhost = localhost\n[server]\nport: 8080\n",
      sourceFormat: "ini",
      targetFormat: "json",
      operation: "convert",
    });

    expect(JSON.parse(output.text ?? "")).toEqual({
      count: "001",
      enabled: "true",
      server: { host: "localhost", port: "8080" },
    });
  });

  it("rejects malformed INI, duplicate keys, and root-section conflicts", () => {
    for (const text of [
      "[broken\nkey=value\n",
      "missing separator\n",
      "key=one\nkey=two\n",
      "name=value\n[name]\nother=value\n",
      "[server]\nhost=one\n[server]\nhost=two\n",
    ]) {
      const result = transformData({
        text,
        sourceFormat: "ini",
        operation: "validate",
      });
      expect(result.ok, text).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("INVALID_INPUT");
        expect(result.error.location).toBeDefined();
      }
    }
  });

  it("rejects values and nesting that INI cannot represent", () => {
    for (const text of [
      "[]",
      '{"value":null}',
      '{"items":[1,2]}',
      '{"outer":{"inner":{"value":"deep"}}}',
      '{"bad:key":"value"}',
    ]) {
      const result = transformData({
        text,
        sourceFormat: "json",
        targetFormat: "ini",
        operation: "convert",
      });
      expect(result.ok, text).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("UNSUPPORTED_VALUE");
    }
  });

  it("parses Properties escapes, namespaces, Unicode, and continuations", () => {
    const output = execute({
      text: [
        "service\\.name.value = api",
        "key\\=part = preserved",
        "greeting = \\u4F60\\u597D",
        "message = hello\\",
        "  world",
      ].join("\n"),
      sourceFormat: "properties",
      targetFormat: "json",
      operation: "convert",
    });

    expect(JSON.parse(output.text ?? "")).toEqual({
      "service.name": { value: "api" },
      "key=part": "preserved",
      greeting: "你好",
      message: "helloworld",
    });
  });

  it("formats Properties while preserving comments and blank lines", () => {
    const output = execute({
      text: "# first\r\nfoo: one\r\n\r\n! second\r\nbar=two\r\n",
      sourceFormat: "properties",
      operation: "format",
    });

    expect(output).toMatchObject({
      format: "properties",
      fileName: "formatted.properties",
      mimeType: "text/plain",
    });
    expect(output.text).toBe("# first\nfoo = one\n\n! second\nbar = two\n");
  });

  it("round-trips escaped Properties path segments and protected names", () => {
    const properties = execute({
      text: '{"service.name":{"key=value":" leading","__proto__":"safe"}}',
      sourceFormat: "json",
      targetFormat: "properties",
      operation: "convert",
    });
    expect(properties.text).toContain(
      "service\\.name.key\\=value = \\ leading",
    );
    expect(properties.text).toContain("service\\.name.__proto__ = safe");

    const json = execute({
      text: properties.text ?? "",
      sourceFormat: "properties",
      targetFormat: "json",
      operation: "convert",
    });
    expect(JSON.parse(json.text ?? "")).toEqual(
      JSON.parse(
        '{"service.name":{"key=value":" leading","__proto__":"safe"}}',
      ),
    );
  });

  it("rejects duplicate, conflicting, and malformed Properties input", () => {
    for (const text of [
      "key=one\nkey=two\n",
      "a=one\na.b=two\n",
      "a.b=two\na=one\n",
      "value=\\u12G4\n",
    ]) {
      const result = transformData({
        text,
        sourceFormat: "properties",
        operation: "validate",
      });
      expect(result.ok, text).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("INVALID_INPUT");
        expect(result.error.location).toBeDefined();
      }
    }
  });

  it("rejects values that Properties cannot represent", () => {
    for (const text of [
      "[]",
      '{"value":null}',
      '{"items":[1,2]}',
      '{"empty":{}}',
    ]) {
      const result = transformData({
        text,
        sourceFormat: "json",
        targetFormat: "properties",
        operation: "convert",
      });
      expect(result.ok, text).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("UNSUPPORTED_VALUE");
    }
  });

  it("drops comments when converting INI and Properties", () => {
    for (const [sourceFormat, text] of [
      ["ini", "; secret note\nkey=value\n"],
      ["properties", "# secret note\nkey=value\n"],
    ] as const) {
      const output = execute({
        text,
        sourceFormat,
        targetFormat: "json",
        operation: "convert",
      });
      expect(output.text).not.toContain("secret note");
      expect(JSON.parse(output.text ?? "")).toEqual({ key: "value" });
    }
  });

  it("escapes and unescapes JSON string literals", () => {
    const escaped = execute({
      text: "line 1\n\t中文",
      sourceFormat: "json",
      operation: "escape",
    });
    expect(escaped.text).toBe('"line 1\\n\\t中文"');
    const unescaped = execute({
      text: escaped.text ?? "",
      sourceFormat: "json",
      operation: "unescape",
    });
    expect(unescaped.text).toBe("line 1\n\t中文");
  });

  it("requires a single string literal when unescaping", () => {
    const result = transformData({
      text: '{"value":"text"}',
      sourceFormat: "json",
      operation: "unescape",
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
  });

  it("returns conversion loss warnings", () => {
    const output = execute({
      text: "# comment\nname: Ada\n",
      sourceFormat: "yaml",
      targetFormat: "json",
      operation: "convert",
    });
    expect(output.warnings?.map((warning) => warning.code)).toContain(
      "YAML_METADATA_LOSS",
    );
  });

  it("enforces the shared text byte limit before parsing", () => {
    expect(
      transformData({
        text: "x".repeat(maxTextInputBytes + 1),
        sourceFormat: "json",
        operation: "format",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
  });
});
