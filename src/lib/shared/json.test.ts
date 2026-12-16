import { describe, expect, it } from "vitest";

import {
  parseJsonText,
  repairJsonText,
  sortJsonKeys,
  transformJsonData,
  type JsonValue,
} from "./json";

describe("shared JSON primitives", () => {
  it("parses JSON values and reports invalid input", () => {
    expect(parseJsonText('{"ok":true}')).toEqual({
      ok: true,
      value: { ok: true },
    });
    const invalid = parseJsonText("{bad");
    expect(invalid).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
  });

  it("sorts object keys recursively without reordering arrays", () => {
    expect(
      sortJsonKeys({ z: 0, items: [{ b: 2, a: 1 }, "keep"], a: null }),
    ).toEqual({
      a: null,
      items: [{ a: 1, b: 2 }, "keep"],
      z: 0,
    });
  });

  it("repairs JSON-like input and reports irreparable locations", () => {
    const repaired = repairJsonText("{name: 'IT Tools', active: true}");
    expect(repaired).toEqual({
      ok: true,
      value: { name: "IT Tools", active: true },
    });
    expect(repairJsonText('{"a": } trailing nonsense')).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        location: { line: 1, column: 9 },
      },
    });
  });

  it("transforms the supported JSON operations with stable output", () => {
    expect(
      transformJsonData({
        text: '{"name":"IT Tools","zero":0}',
        operation: "format",
      }),
    ).toEqual({
      ok: true,
      value: {
        text: '{\n  "name": "IT Tools",\n  "zero": 0\n}',
        format: "json",
        fileName: "formatted.json",
        mimeType: "application/json",
        jsonValue: { name: "IT Tools", zero: 0 },
      },
    });
    expect(
      transformJsonData({ text: '{"ok":true}', operation: "validate" }),
    ).toEqual({
      ok: true,
      value: {
        text: undefined,
        format: "json",
        fileName: "formatted.json",
        mimeType: "application/json",
      },
    });
    expect(
      transformJsonData({
        text: '{"b":2,"a":1}',
        operation: "minify",
      }),
    ).toMatchObject({
      ok: true,
      value: { text: '{"b":2,"a":1}', jsonValue: { b: 2, a: 1 } },
    });
    const sorted: JsonValue = { b: 2, a: 1 };
    expect(
      transformJsonData({ text: JSON.stringify(sorted), operation: "sort" }),
    ).toEqual({
      ok: true,
      value: {
        text: '{\n  "a": 1,\n  "b": 2\n}',
        format: "json",
        fileName: "formatted.json",
        mimeType: "application/json",
        jsonValue: { a: 1, b: 2 },
      },
    });
    expect(transformJsonData({ text: "{a: 1}", operation: "repair" })).toEqual({
      ok: true,
      value: {
        text: '{\n  "a": 1\n}',
        format: "json",
        fileName: "formatted.json",
        mimeType: "application/json",
        jsonValue: { a: 1 },
      },
    });
  });

  it("rejects empty and binary input and invalid JSON", () => {
    expect(transformJsonData({ text: "  ", operation: "format" })).toEqual({
      ok: false,
      error: { code: "EMPTY_INPUT", message: "Input is empty." },
    });
    expect(transformJsonData({ text: "a\0b", operation: "format" })).toEqual({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "The input appears to contain binary data.",
      },
    });
    expect(
      transformJsonData({ text: "{bad", operation: "format" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
  });
});
