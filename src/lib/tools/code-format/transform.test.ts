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
    const result = await executeCodeFormat({
      operation: "format",
      language,
      source,
      options,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.output).toMatch(expected);
  });

  it("applies JavaScript and SQL style options", async () => {
    const javascript = await executeCodeFormat({
      operation: "format",
      language: "javascript",
      source: 'const message = "hello";',
      options,
    });
    expect(javascript.ok && javascript.value.output).toBe(
      "const message = 'hello'\n",
    );
    const sql = await executeCodeFormat({
      operation: "format",
      language: "sql",
      source: "select * from users;",
      options,
    });
    expect(sql.ok && sql.value.output).toContain("SELECT");
  });

  it("returns structured errors for empty and malformed input", async () => {
    const empty = await executeCodeFormat({
      operation: "format",
      language: "javascript",
      source: " ",
      options,
    });
    expect(!empty.ok && empty.error.code).toBe("EMPTY_INPUT");
    const malformed = await executeCodeFormat({
      operation: "format",
      language: "javascript",
      source: "const = ;",
      options,
    });
    expect(!malformed.ok && malformed.error.code).toBe("INVALID_INPUT");
    if (!malformed.ok) expect(malformed.error.location?.line).toBe(1);
  });

  it.each<[CodeFormatLanguage, string, RegExp]>([
    ["html", "<main>  <p>Hello</p>  </main>", /<main> <p>Hello<\/p> <\/main>/],
    [
      "css",
      ".card { color: rgb(255, 0, 0); --gap: 8px; }",
      /\.card\{color:red;--gap:8px\}/,
    ],
    [
      "javascript",
      "const greet = (name) => { return `Hello, ${name}!`; };",
      /const greet=name=>\{return`Hello, \$\{name\}!`\};/,
    ],
    [
      "sql",
      "select  'a  b'  as value\nfrom users;",
      /select 'a  b' as value from users;/i,
    ],
    ["markdown", "# Title\n\n\n- one\n- two\n", /# Title/],
  ])(
    "minifies %s without growing output",
    async (language, source, expected) => {
      const result = await executeCodeFormat({
        operation: "minify",
        language,
        source,
        options,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.output).toMatch(expected);
      expect(result.value.outputBytes).toBeLessThanOrEqual(
        result.value.inputBytes,
      );
    },
  );

  it("preserves semantic JavaScript names, JSX, SQL comments, and HTML preformatted text", async () => {
    const javascript = await executeCodeFormat({
      operation: "minify",
      language: "javascript",
      source: "const LongName = ({name}) => <strong>{name}</strong>;",
      options,
    });
    expect(javascript.ok && javascript.value.output).toContain("LongName");
    expect(javascript.ok && javascript.value.output).toContain("<strong>");

    const sql = await executeCodeFormat({
      operation: "minify",
      language: "sql",
      source: "select 1; -- keep hint\nselect $$a  b$$;",
      options: { ...options, sqlDialect: "postgresql" },
    });
    expect(sql.ok && sql.value.output).toContain("-- keep hint\n");
    expect(sql.ok && sql.value.output).toContain("$$a  b$$");

    const html = await executeCodeFormat({
      operation: "minify",
      language: "html",
      source: "<pre>one   two\nthree</pre>",
      options,
    });
    expect(html.ok && html.value.output).toContain("one   two\nthree");
  });

  it("preserves hashbangs, license and conditional comments, and dialect-specific SQL tokens", async () => {
    const javascript = await executeCodeFormat({
      operation: "minify",
      language: "javascript",
      source:
        "#!/usr/bin/env node\n/*! @license MIT */\nconst LongName = 1; // remove",
      options,
    });
    expect(javascript.ok && javascript.value.output).toContain(
      "#!/usr/bin/env node",
    );
    expect(javascript.ok && javascript.value.output).toContain("@license MIT");
    expect(javascript.ok && javascript.value.output).not.toContain("remove");

    const html = await executeCodeFormat({
      operation: "minify",
      language: "html",
      source:
        "<!--[if IE]><script src=legacy.js></script><![endif]--><p>ok</p>",
      options,
    });
    expect(html.ok && html.value.output).toContain("[if IE]");

    const postgresql = await executeCodeFormat({
      operation: "minify",
      language: "sql",
      source: "select payload #> '{path}' from documents;",
      options: { ...options, sqlDialect: "postgresql" },
    });
    expect(postgresql.ok && postgresql.value.output).toContain("#>");

    const oracle = await executeCodeFormat({
      operation: "minify",
      language: "sql",
      source: "select q'[don't  collapse]' from dual;",
      options: { ...options, sqlDialect: "plsql" },
    });
    expect(oracle.ok && oracle.value.output).toContain("q'[don't  collapse]'");
  });

  it("reports minification syntax locations and rejects oversized input", async () => {
    const malformed = await executeCodeFormat({
      operation: "minify",
      language: "javascript",
      source: "const = ;",
      options,
    });
    expect(!malformed.ok && malformed.error.location?.line).toBe(1);

    const oversized = await executeCodeFormat({
      operation: "minify",
      language: "css",
      source: "a".repeat(5 * 1024 * 1024 + 1),
      options,
    });
    expect(!oversized.ok && oversized.error.code).toBe("LIMIT_EXCEEDED");
  });
});
