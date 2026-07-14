import { describe, expect, it } from "vitest";

import type { DataTransformInput } from "./types";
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
});
