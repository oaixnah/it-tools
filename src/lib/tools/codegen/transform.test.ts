import { describe, expect, it } from "vitest";
import { generateDataStructure } from "./transform";
import type { CodegenLanguage } from "./types";

describe("data structure generator", () => {
  it.each([
    "typescript",
    "javascript",
    "go",
    "java",
    "python",
    "csharp",
    "rust",
  ] satisfies CodegenLanguage[])(
    "generates a pure %s model",
    async (language) => {
      const result = await generateDataStructure({
        sourceFormat: "json",
        language,
        rootName: "Person",
        text: '{"user-id":1,"name":"Ada","tags":["data"]}',
      });
      expect(result).toMatchObject({ ok: true });
      if (result.ok) {
        expect(result.value.text).toContain("Person");
        expect(result.value.text).not.toContain("fetch(");
      }
    },
  );
  it.each([
    ["yaml", "name: Ada\n"],
    ["xml", "<person><name>Ada</name></person>"],
  ] as const)("accepts %s input", async (sourceFormat, text) => {
    const result = await generateDataStructure({
      sourceFormat,
      language: "typescript",
      rootName: "Root",
      text,
    });
    expect(result).toMatchObject({ ok: true });
  });
  it.each([
    "typescript",
    "javascript",
    "go",
    "java",
    "python",
    "csharp",
    "rust",
  ] satisfies CodegenLanguage[])(
    "generates a named %s root for top-level arrays",
    async (language) => {
      const result = await generateDataStructure({
        sourceFormat: "json",
        language,
        rootName: "Results",
        text: '[{"id":1},{"id":2}]',
      });
      expect(result).toMatchObject({ ok: true });
      if (result.ok) {
        expect(result.value.text).toContain("Results");
        expect(result.value.text).toContain("ResultsItem");
      }
    },
  );
  it("stably normalizes conflicting and reserved field names", async () => {
    const result = await generateDataStructure({
      sourceFormat: "json",
      language: "go",
      rootName: "Root",
      text: '{"user-id":1,"user_id":2,"class":true}',
    });
    expect(result).toMatchObject({ ok: true });
    if (result.ok) {
      expect(result.value.text).toContain("UserId int64");
      expect(result.value.text).toContain("UserId2 int64");
      expect(result.value.text).toContain("ClassValue bool");
    }
  });
});
