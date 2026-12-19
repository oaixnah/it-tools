import { describe, expect, it } from "vitest";
import {
  analyzeText,
  convertTextCase,
  executeTextTool,
  formatTextAnalysis,
  transformLines,
  validateTextInput,
} from "./transform";
import { maxTextInputBytes } from "./types";

describe("text case conversion", () => {
  it("supports display and identifier case modes", () => {
    expect(convertTextCase("hello HTTPServer 2", "uppercase")).toBe(
      "HELLO HTTPSERVER 2",
    );
    expect(convertTextCase("hELLO world! nEXT.", "title-case")).toBe(
      "Hello World! Next.",
    );
    expect(convertTextCase("hELLO world! nEXT.", "sentence-case")).toBe(
      "Hello world! Next.",
    );
    expect(convertTextCase("HTTPServer user_id 2FA", "camel-case")).toBe(
      "httpServerUserId2Fa",
    );
    expect(convertTextCase("HTTPServer user_id 2FA", "pascal-case")).toBe(
      "HttpServerUserId2Fa",
    );
    expect(convertTextCase("Hello 世界 2", "snake-case")).toBe("hello_世界_2");
    expect(convertTextCase("Hello 世界 2", "kebab-case")).toBe("hello-世界-2");
  });
});

describe("line transformations", () => {
  it("sorts naturally and preserves CRLF plus the trailing newline", () => {
    expect(
      transformLines("line10\r\nline2\r\nline1\r\n", {
        operation: "sort",
        direction: "ascending",
      }),
    ).toEqual({ ok: true, value: "line1\r\nline2\r\nline10\r\n" });
  });

  it("deduplicates, reverses, filters, numbers, affixes, and removes blanks", () => {
    expect(transformLines("a\nb\na", { operation: "deduplicate" })).toEqual({
      ok: true,
      value: "a\nb",
    });
    expect(transformLines("a\nb", { operation: "reverse" })).toEqual({
      ok: true,
      value: "b\na",
    });
    expect(
      transformLines("Ada\nLinus", {
        operation: "filter",
        query: "ada",
        mode: "include",
        caseSensitive: false,
      }),
    ).toEqual({ ok: true, value: "Ada" });
    expect(
      transformLines("a\nb", {
        operation: "number",
        start: 3,
        separator: ". ",
      }),
    ).toEqual({ ok: true, value: "3. a\n4. b" });
    expect(
      transformLines("a", { operation: "affix", prefix: "<", suffix: ">" }),
    ).toEqual({ ok: true, value: "<a>" });
    expect(
      transformLines("a\n \n\nb\n", { operation: "remove-blank" }),
    ).toEqual({ ok: true, value: "a\nb\n" });
  });

  it("replaces literals and validates required parameters", () => {
    expect(
      transformLines("Ada ada", {
        operation: "replace",
        search: "ada",
        replacement: "Grace",
        caseSensitive: false,
      }),
    ).toEqual({ ok: true, value: "Grace Grace" });
    expect(
      transformLines("Ada", {
        operation: "replace",
        search: "ada",
        replacement: "$& Lovelace",
        caseSensitive: false,
      }),
    ).toEqual({ ok: true, value: "$& Lovelace" });
    expect(
      transformLines("a", {
        operation: "filter",
        query: "",
        mode: "include",
        caseSensitive: true,
      }).ok,
    ).toBe(false);
    expect(
      transformLines("a", {
        operation: "replace",
        search: "",
        replacement: "x",
        caseSensitive: true,
      }).ok,
    ).toBe(false);
  });
});

describe("text statistics", () => {
  it("counts graphemes, multilingual words, lines, bytes, and frequency", () => {
    const stats = analyzeText("e\u0301 😀\n你好 hello", "zh");
    expect(stats.characters).toBe(12);
    expect(stats.lines).toBe(2);
    expect(stats.words).toBeGreaterThanOrEqual(3);
    expect(stats.bytes).toBe(
      new TextEncoder().encode("e\u0301 😀\n你好 hello").byteLength,
    );
    expect(stats.frequency[0]).toEqual({ character: "l", count: 2 });
    expect(formatTextAnalysis(stats, "en")).toContain("Character frequency");
  });

  it("formats reports with localized labels and reading-time units", () => {
    const stats = analyzeText("hello 世界", "zh");
    const en = formatTextAnalysis(stats, "en");
    const zh = formatTextAnalysis(stats, "zh");

    expect(en).toContain(`Characters: ${stats.characters}`);
    expect(en).toContain("Non-whitespace characters: ");
    expect(en).toContain("Estimated reading time: ");
    expect(en).toContain(`${stats.readingTimeSeconds} seconds`);
    expect(en).toContain(`Character frequency\n`);
    expect(zh).toContain(`字符数: ${stats.characters}`);
    expect(zh).toContain("非空白字符: ");
    expect(zh).toContain(`词数: ${stats.words}`);
    expect(zh).toContain(`行数: ${stats.lines}`);
    expect(zh).toContain(`UTF-8 字节: ${stats.bytes}`);
    expect(zh).toContain(`预计阅读时间: ${stats.readingTimeSeconds} 秒`);
    expect(zh).toContain("字符频率\n");
  });

  it("returns zeroes for empty text", () => {
    expect(analyzeText("", "en")).toMatchObject({
      characters: 0,
      words: 0,
      lines: 0,
      bytes: 0,
      readingTimeSeconds: 0,
      frequency: [],
    });
  });
});

describe("text execution limits", () => {
  it("rejects binary-looking and oversized inputs", () => {
    expect(validateTextInput("a\0b").ok).toBe(false);
    expect(validateTextInput("a".repeat(maxTextInputBytes + 1)).ok).toBe(false);
  });

  it("uses the shared request and response contract", () => {
    expect(
      executeTextTool({ kind: "case", text: "Ada", mode: "lowercase" }),
    ).toEqual({ ok: true, value: { kind: "text", text: "ada" } });
    const result = executeTextTool({
      kind: "statistics",
      text: "Ada",
      locale: "en",
    });
    expect(result.ok && result.value.kind).toBe("statistics");
  });
});
