import { describe, expect, it } from "vitest";
import { executeTextGenerator } from "./transform";

describe("executeTextGenerator", () => {
  it("creates Unicode and ASCII slugs with stable separators", () => {
    const unicode = executeTextGenerator({
      kind: "slug",
      text: "你好, Café & Tools",
      separator: "-",
      lowercase: true,
      asciiOnly: false,
      maxLength: 80,
    });
    expect(unicode.ok && unicode.value.text).toBe("你好-café-tools");
    const ascii = executeTextGenerator({
      kind: "slug",
      text: "Café déjà vu",
      separator: "_",
      lowercase: true,
      asciiOnly: true,
      maxLength: 12,
    });
    expect(ascii.ok && ascii.value.text).toBe("cafe_deja_vu");
  });

  it("rejects empty ASCII results and invalid limits", () => {
    const empty = executeTextGenerator({
      kind: "slug",
      text: "你好",
      separator: "-",
      lowercase: true,
      asciiOnly: true,
      maxLength: 80,
    });
    expect(!empty.ok && empty.error.code).toBe("INVALID_INPUT");
    const excessive = executeTextGenerator({
      kind: "lorem",
      unit: "paragraphs",
      count: 21,
      seed: "seed",
      classicStart: false,
    });
    expect(!excessive.ok && excessive.error.code).toBe("LIMIT_EXCEEDED");
  });

  it("generates deterministic Lorem Ipsum for every unit", () => {
    for (const [unit, count] of [
      ["words", 8],
      ["sentences", 3],
      ["paragraphs", 2],
    ] as const) {
      const request = {
        kind: "lorem" as const,
        unit,
        count,
        seed: "stable",
        classicStart: false,
      };
      const first = executeTextGenerator(request);
      const second = executeTextGenerator(request);
      expect(first.ok && first.value.text).toBe(second.ok && second.value.text);
    }
  });

  it("keeps requested Lorem unit counts when using the classic opening", () => {
    const sentences = executeTextGenerator({
      kind: "lorem",
      unit: "sentences",
      count: 3,
      seed: "classic",
      classicStart: true,
    });
    expect(sentences.ok && sentences.value.text).toMatch(
      /^Lorem ipsum dolor sit amet/u,
    );
    expect(
      sentences.ok && (sentences.value.text.match(/\./gu)?.length ?? 0),
    ).toBe(3);
  });

  it.each(["Standard", "Small", "Slant"] as const)(
    "renders the %s FIGlet font",
    (font) => {
      const result = executeTextGenerator({
        kind: "ascii-art",
        text: "IT",
        font,
        width: 80,
      });
      expect(result.ok && result.value.text).toContain("_");
    },
  );

  it("enforces printable ASCII and width limits", () => {
    const unicode = executeTextGenerator({
      kind: "ascii-art",
      text: "你好",
      font: "Standard",
      width: 80,
    });
    expect(!unicode.ok && unicode.error.code).toBe("INVALID_INPUT");
    const narrow = executeTextGenerator({
      kind: "ascii-art",
      text: "IT",
      font: "Standard",
      width: 20,
    });
    expect(!narrow.ok && narrow.error.code).toBe("INVALID_INPUT");
  });

  it.each(["vscode", "sublime", "jetbrains"] as const)(
    "serializes %s snippets safely",
    (target) => {
      const result = executeTextGenerator({
        kind: "snippet",
        target,
        name: "Fetch & Parse",
        prefix: "fetch-json",
        description: 'Fetch "JSON" & parse it',
        scope: "javascript",
        source: 'const value = "${1:url}";\n$0',
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      if (target === "vscode") {
        expect(() => JSON.parse(result.value.text)).not.toThrow();
        expect(result.value.fileName.endsWith(".code-snippets")).toBe(true);
      } else if (target === "sublime") {
        expect(result.value.text).toContain("<![CDATA[");
        expect(result.value.text).toContain("&amp;");
      } else {
        expect(result.value.text).toContain("$P1$");
        expect(result.value.text).toContain("$END$");
        expect(result.value.text).toContain("&amp;");
        expect(result.value.text).toContain('defaultValue="url"');
      }
    },
  );
});
