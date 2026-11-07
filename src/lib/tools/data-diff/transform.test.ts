import { describe, expect, it } from "vitest";

import type { DataDiffInput } from "./types";
import { transformDataDiff } from "./transform";

function execute(input: DataDiffInput) {
  const result = transformDataDiff(input);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("transformDataDiff", () => {
  it("compares JSON values and structures using escaped JSON Pointers", () => {
    const output = execute({
      operation: "compare",
      left: {
        format: "json",
        text: '{"same":true,"name":"old","value":1,"a/b":{"~key":false},"removed":0}',
      },
      right: {
        format: "json",
        text: '{"same":true,"name":"new","value":"1","a/b":{"~key":true},"added":"你好"}',
      },
    });

    expect(output.operation).toBe("compare");
    if (output.operation !== "compare") return;
    expect(output.dataDiff).toEqual([
      expect.objectContaining({ path: "/a~1b/~0key", kind: "changed" }),
      expect.objectContaining({ path: "/added", kind: "added" }),
      expect.objectContaining({ path: "/name", kind: "changed" }),
      expect.objectContaining({ path: "/removed", kind: "removed" }),
      expect.objectContaining({
        path: "/value",
        kind: "type-changed",
        beforeType: "number",
        afterType: "string",
      }),
    ]);
    expect(output.structureDiff).toEqual([
      expect.objectContaining({ path: "/added", kind: "added" }),
      expect.objectContaining({ path: "/removed", kind: "removed" }),
      expect.objectContaining({ path: "/value", kind: "type-changed" }),
    ]);
    expect(output.fileName).toBe("data.patch.json");
    expect(output.mimeType).toBe("application/json-patch+json");
  });

  it("ignores object order, comments, and formatting across all structured formats", () => {
    const samples = [
      { format: "json", text: '{"app":{"name":"IT Tools","port":"3000"}}' },
      { format: "yaml", text: 'app:\n  port: "3000"\n  name: IT Tools\n' },
      {
        format: "xml",
        text: "<app><name>IT Tools</name><port>3000</port></app>",
      },
      { format: "toml", text: '[app]\nname = "IT Tools"\nport = "3000"\n' },
      {
        format: "ini",
        text: "; ignored\n[app]\nname = IT Tools\nport = 3000\n",
      },
      {
        format: "properties",
        text: "# ignored\napp.name = IT Tools\napp.port = 3000\n",
      },
    ] as const;

    for (const left of samples) {
      for (const right of samples) {
        const output = execute({ operation: "compare", left, right });
        expect(output.operation).toBe("compare");
        if (output.operation === "compare") {
          expect(output.dataDiff, `${left.format} -> ${right.format}`).toEqual(
            [],
          );
          expect(output.structureDiff).toEqual([]);
          expect(output.patch).toEqual([]);
        }
      }
    }
  });

  it("compares arrays by index and generates a patch that reproduces the right value", () => {
    const output = execute({
      operation: "compare",
      left: { format: "json", text: '{"items":["a","b"],"old":true}' },
      right: {
        format: "yaml",
        text: "items:\n  - a\n  - c\n  - d\nnew: true\n",
      },
    });
    expect(output.operation).toBe("compare");
    if (output.operation !== "compare") return;
    expect(output.dataDiff).toEqual([
      expect.objectContaining({ path: "/items/1", kind: "changed" }),
      expect.objectContaining({ path: "/items/2", kind: "added" }),
      expect.objectContaining({ path: "/new", kind: "added" }),
      expect.objectContaining({ path: "/old", kind: "removed" }),
    ]);
    expect(output.structureDiff).toEqual([
      expect.objectContaining({ path: "/items/2", kind: "added" }),
      expect.objectContaining({ path: "/new", kind: "added" }),
      expect.objectContaining({ path: "/old", kind: "removed" }),
    ]);

    const applied = execute({
      operation: "apply",
      base: { format: "json", text: '{"items":["a","b"],"old":true}' },
      patchText: output.patchText,
    });
    expect(applied.operation).toBe("apply");
    if (applied.operation === "apply") {
      expect(JSON.parse(applied.text)).toEqual({
        items: ["a", "c", "d"],
        new: true,
      });
    }
  });

  it("supports root scalar patches and reports a single root type change", () => {
    const output = execute({
      operation: "compare",
      left: { format: "json", text: "1" },
      right: { format: "json", text: '{"value":1}' },
    });
    expect(output.operation).toBe("compare");
    if (output.operation !== "compare") return;
    expect(output.dataDiff).toEqual([
      expect.objectContaining({ path: "", kind: "type-changed" }),
    ]);
    expect(output.structureDiff).toHaveLength(1);
    expect(output.patch).toEqual([
      { op: "replace", path: "", value: { value: 1 } },
    ]);
  });

  it("applies every RFC 6902 operation without mutating the base input", () => {
    const baseText = JSON.stringify({
      source: { value: 1 },
      list: ["a", "b"],
      removeMe: true,
    });
    const output = execute({
      operation: "apply",
      base: { format: "json", text: baseText },
      patchText: JSON.stringify([
        { op: "test", path: "/source/value", value: 1 },
        { op: "add", path: "/list/-", value: "c" },
        { op: "replace", path: "/source/value", value: 2 },
        { op: "copy", from: "/source", path: "/copied" },
        { op: "move", from: "/list/0", path: "/first" },
        { op: "remove", path: "/removeMe" },
      ]),
    });
    expect(output.operation).toBe("apply");
    if (output.operation !== "apply") return;
    expect(JSON.parse(output.text)).toEqual({
      copied: { value: 2 },
      first: "a",
      list: ["b", "c"],
      source: { value: 2 },
    });
    expect(baseText).toContain('"removeMe":true');
  });

  it("keeps the base format when applying patches", () => {
    const output = execute({
      operation: "apply",
      base: { format: "yaml", text: "app:\n  enabled: false\n" },
      patchText: '[{"op":"replace","path":"/app/enabled","value":true}]',
    });
    expect(output).toEqual(
      expect.objectContaining({
        operation: "apply",
        format: "yaml",
        fileName: "patched.yaml",
        mimeType: "application/yaml",
        text: "app:\n  enabled: true\n",
      }),
    );
  });

  it("rejects empty and malformed inputs with field information", () => {
    const cases: DataDiffInput[] = [
      {
        operation: "compare",
        left: { format: "json", text: "" },
        right: { format: "json", text: "{}" },
      },
      {
        operation: "compare",
        left: { format: "json", text: "{}" },
        right: { format: "yaml", text: "broken: [" },
      },
      {
        operation: "apply",
        base: { format: "json", text: "{}" },
        patchText: "",
      },
      {
        operation: "apply",
        base: { format: "json", text: "{}" },
        patchText: "{}",
      },
    ];

    expect(cases.map(transformDataDiff)).toEqual([
      expect.objectContaining({
        ok: false,
        error: expect.objectContaining({ field: "left" }),
      }),
      expect.objectContaining({
        ok: false,
        error: expect.objectContaining({ field: "right" }),
      }),
      expect.objectContaining({
        ok: false,
        error: expect.objectContaining({ field: "patch" }),
      }),
      expect.objectContaining({
        ok: false,
        error: expect.objectContaining({
          code: "INVALID_PATCH",
          field: "patch",
        }),
      }),
    ]);
  });

  it("rejects invalid and failed patches atomically", () => {
    for (const patchText of [
      '[{"op":"unknown","path":"/value"}]',
      '[{"op":"remove","path":"/missing"}]',
      '[{"op":"test","path":"/value","value":2}]',
      '[{"op":"replace","path":"not-a-pointer","value":2}]',
    ]) {
      const result = transformDataDiff({
        operation: "apply",
        base: { format: "json", text: '{"value":1}' },
        patchText,
      });
      expect(result.ok, patchText).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("INVALID_PATCH");
        expect(result.error.field).toBe("patch");
      }
    }
  });

  it("blocks prototype modification paths", () => {
    for (const path of [
      "/__proto__/polluted",
      "/constructor/prototype/polluted",
    ]) {
      const result = transformDataDiff({
        operation: "apply",
        base: { format: "json", text: "{}" },
        patchText: JSON.stringify([{ op: "add", path, value: true }]),
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("INVALID_PATCH");
    }
    expect(
      (Object.prototype as { polluted?: boolean }).polluted,
    ).toBeUndefined();
  });

  it("reports output incompatibility for the preserved base format", () => {
    const result = transformDataDiff({
      operation: "apply",
      base: { format: "toml", text: 'name = "demo"\n' },
      patchText: '[{"op":"add","path":"/missing","value":null}]',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UNSUPPORTED_VALUE");
      expect(result.error.field).toBe("base");
      expect(result.error.message).toContain("cannot represent null");
    }
  });

  it("handles large arrays", () => {
    const left = Array.from({ length: 2_000 }, (_, index) => ({ index }));
    const right = [...left, { index: 2_000 }];
    const output = execute({
      operation: "compare",
      left: { format: "json", text: JSON.stringify(left) },
      right: { format: "json", text: JSON.stringify(right) },
    });
    expect(output.operation).toBe("compare");
    if (output.operation === "compare") {
      expect(output.dataDiff).toEqual([
        expect.objectContaining({ path: "/2000", kind: "added" }),
      ]);
      expect(output.patch).toHaveLength(1);
    }
  });
});
