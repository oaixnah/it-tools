import { describe, expect, it } from "vitest";
import { executeCodeFormat } from "./transform";
import type { CodeFormatLanguage, CodeFormatOptions } from "./types";

const options: CodeFormatOptions = {
  indent: "2",
  printWidth: 80,
  singleQuote: true,
  semi: false,
  sqlDialect: "sql",
  sqlKeywordCase: "upper",
};

describe("executeCodeFormat", () => {
  it.each<[CodeFormatLanguage, string, RegExp]>([
    ["html", "<main><p>Hello</p></main>", /<main><p>Hello<\/p><\/main>\n/],
    ["css", ".a{color:red}", /\.a \{\n\s+color: red;/],
    ["javascript", 'const x={name:"Ada"}', /const x = \{ name: 'Ada' \}/],
    ["sql", "select id from users where active=true", /SELECT\n\s+id\nFROM/],
    ["markdown", "# Title\n\n- one\n- two", /# Title/],
  ])("formats %s locally", async (language, source, expected) => {
    const result = await executeCodeFormat({ language, source, options });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.formatted).toMatch(expected);
  });

  it("applies JavaScript and SQL style options", async () => {
    const javascript = await executeCodeFormat({
      language: "javascript",
      source: 'const message = "hello";',
      options,
    });
    expect(javascript.ok && javascript.value.formatted).toBe(
      "const message = 'hello'\n",
    );
    const sql = await executeCodeFormat({
      language: "sql",
      source: "select * from users;",
      options,
    });
    expect(sql.ok && sql.value.formatted).toContain("SELECT");
  });

  it("returns structured errors for empty and malformed input", async () => {
    const empty = await executeCodeFormat({
      language: "javascript",
      source: " ",
      options,
    });
    expect(!empty.ok && empty.error.code).toBe("EMPTY_INPUT");
    const malformed = await executeCodeFormat({
      language: "javascript",
      source: "const = ;",
      options,
    });
    expect(!malformed.ok && malformed.error.code).toBe("INVALID_INPUT");
    if (!malformed.ok) expect(malformed.error.location?.line).toBe(1);
  });
});
