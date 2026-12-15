import { describe, expect, it } from "vitest";
import { executeUnicodeTool } from "./transform";

describe("executeUnicodeTool", () => {
  it("looks up characters, code points, aliases, and Unicode 17 names", () => {
    for (const query of [
      "A",
      "U+0041",
      "0041",
      "65",
      "LATIN CAPITAL LETTER A",
    ]) {
      const result = executeUnicodeTool({ kind: "lookup", query, limit: 100 });
      expect(result.ok).toBe(true);
      if (result.ok && result.value.kind === "lookup") {
        expect(result.value.results[0]?.code).toBe("U+0041");
        expect(result.value.unicodeVersion).toBe("17.0.0");
      }
    }
    const sidetic = executeUnicodeTool({ kind: "lookup", query: "U+10940" });
    expect(
      sidetic.ok &&
        sidetic.value.kind === "lookup" &&
        sidetic.value.results[0]?.name,
    ).toBe("SIDETIC LETTER N01");
  });

  it("finds names generated for Hangul, CJK, and Tangut ranges", () => {
    const cases = [
      ["HANGUL SYLLABLE GAG", "U+AC01"],
      ["CJK UNIFIED IDEOGRAPH-4E01", "U+4E01"],
      ["TANGUT IDEOGRAPH-17001", "U+17001"],
    ] as const;
    for (const [query, code] of cases) {
      const result = executeUnicodeTool({ kind: "lookup", query });
      expect(
        result.ok &&
          result.value.kind === "lookup" &&
          result.value.results[0]?.code,
      ).toBe(code);
    }
  });

  it("reports properties, escapes, reserved and private-use code points", () => {
    const letter = executeUnicodeTool({ kind: "lookup", query: "é" });
    expect(letter.ok).toBe(true);
    if (letter.ok && letter.value.kind === "lookup") {
      expect(letter.value.results[0]).toMatchObject({
        category: "Lowercase_Letter",
        script: "Latin",
        block: "Latin_1_Supplement",
        htmlEscape: "&#xE9;",
      });
    }
    const privateUse = executeUnicodeTool({ kind: "lookup", query: "U+E000" });
    expect(
      privateUse.ok &&
        privateUse.value.kind === "lookup" &&
        privateUse.value.results[0]?.name,
    ).toContain("private-use");
    const reserved = executeUnicodeTool({ kind: "lookup", query: "U+0378" });
    expect(
      reserved.ok &&
        reserved.value.kind === "lookup" &&
        reserved.value.results[0]?.name,
    ).toContain("reserved");
  });

  it("finds bidi controls, invisible whitespace, emoji controls, and unpaired surrogates", () => {
    const result = executeUnicodeTool({
      kind: "inspect",
      text: `a\u00a0b\u202ec\u200d${String.fromCharCode(0xd800)}`,
    });
    expect(result.ok).toBe(true);
    if (!result.ok || result.value.kind !== "inspect") return;
    expect(result.value.counts.high).toBeGreaterThanOrEqual(2);
    expect(result.value.counts.medium).toBeGreaterThanOrEqual(2);
    expect(result.value.counts.info).toBe(0);
    expect(result.value.findings.map((finding) => finding.code)).toEqual(
      expect.arrayContaining(["U+00A0", "U+202E", "U+200D", "U+D800"]),
    );
    expect(result.value.escapedText).toContain("⟦U+202E");

    const emoji = executeUnicodeTool({
      kind: "inspect",
      text: "👩‍💻 ☀️ a‍b",
    });
    expect(emoji.ok).toBe(true);
    if (emoji.ok && emoji.value.kind === "inspect") {
      expect(
        emoji.value.findings.some(
          (finding) => finding.code === "U+200D" && finding.risk === "info",
        ),
      ).toBe(true);
      expect(
        emoji.value.findings.some(
          (finding) => finding.code === "U+200D" && finding.risk === "medium",
        ),
      ).toBe(true);
    }
  });

  it("caps finding details while preserving complete totals", () => {
    const result = executeUnicodeTool({
      kind: "inspect",
      text: "\u200b".repeat(10_001),
    });
    expect(result.ok).toBe(true);
    if (result.ok && result.value.kind === "inspect") {
      expect(result.value.findings).toHaveLength(10_000);
      expect(result.value.totalFindings).toBe(10_001);
      expect(result.value.truncated).toBe(true);
    }
  });

  it("detects Unicode BOMs, strict UTF-8, ASCII ambiguity, and binary warnings", () => {
    const utf8 = executeUnicodeTool({
      kind: "detect-encoding",
      fileName: "utf8.txt",
      bytes: new Uint8Array([
        0xef, 0xbb, 0xbf, 0xe4, 0xbd, 0xa0, 0xe5, 0xa5, 0xbd,
      ]),
    });
    expect(
      utf8.ok && utf8.value.kind === "detect-encoding" && utf8.value.bom,
    ).toBe("UTF-8");
    expect(
      utf8.ok && utf8.value.kind === "detect-encoding" && utf8.value.strictUtf8,
    ).toBe(true);

    const utf16 = executeUnicodeTool({
      kind: "detect-encoding",
      fileName: "utf16.txt",
      bytes: new Uint8Array([0xff, 0xfe, 0x41, 0x00]),
    });
    expect(
      utf16.ok && utf16.value.kind === "detect-encoding" && utf16.value.bom,
    ).toBe("UTF-16LE");

    const utf16be = executeUnicodeTool({
      kind: "detect-encoding",
      fileName: "utf16be.txt",
      bytes: new Uint8Array([0xfe, 0xff, 0x00, 0x41]),
    });
    expect(
      utf16be.ok &&
        utf16be.value.kind === "detect-encoding" &&
        utf16be.value.bom,
    ).toBe("UTF-16BE");

    const ascii = executeUnicodeTool({
      kind: "detect-encoding",
      fileName: "ascii.txt",
      bytes: new TextEncoder().encode("plain text"),
    });
    expect(
      ascii.ok &&
        ascii.value.kind === "detect-encoding" &&
        ascii.value.asciiOnly,
    ).toBe(true);
    expect(
      ascii.ok &&
        ascii.value.kind === "detect-encoding" &&
        ascii.value.warnings.join(" "),
    ).toContain("ASCII");

    const binary = executeUnicodeTool({
      kind: "detect-encoding",
      fileName: "binary.bin",
      bytes: new Uint8Array([0x00, 0x81, 0xff, 0x00, 0x10]),
    });
    expect(
      binary.ok &&
        binary.value.kind === "detect-encoding" &&
        binary.value.warnings.join(" "),
    ).toContain("NUL");

    for (const bytes of [
      [0xd6, 0xd0, 0xce, 0xc4, 0xb2, 0xe2, 0xca, 0xd4],
      [0x93, 0xfa, 0x96, 0x7b, 0x8c, 0xea],
      [0x93, 0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x94, 0x20, 0x80],
    ]) {
      const heuristic = executeUnicodeTool({
        kind: "detect-encoding",
        fileName: "legacy.txt",
        bytes: new Uint8Array(bytes),
      });
      expect(
        heuristic.ok &&
          heuristic.value.kind === "detect-encoding" &&
          heuristic.value.candidates.length,
      ).toBeGreaterThan(0);
      expect(
        heuristic.ok &&
          heuristic.value.kind === "detect-encoding" &&
          heuristic.value.warnings.join(" "),
      ).toContain("heuristic");
    }
  });

  it("rejects empty and oversized inputs", () => {
    const empty = executeUnicodeTool({
      kind: "detect-encoding",
      fileName: "empty",
      bytes: new Uint8Array(),
    });
    expect(!empty.ok && empty.error.code).toBe("EMPTY_INPUT");
    const oversized = executeUnicodeTool({
      kind: "detect-encoding",
      fileName: "large",
      bytes: new Uint8Array(5 * 1024 * 1024 + 1),
    });
    expect(!oversized.ok && oversized.error.code).toBe("LIMIT_EXCEEDED");
  });
});
