import { describe, expect, it } from "vitest";
import { generateGitignore, gitignorePresetIds } from "./gitignore";

describe("generateGitignore", () => {
  it("merges presets in canonical order and removes duplicate patterns", () => {
    const result = generateGitignore({
      version: 1,
      presets: ["rust", "node", "java"],
      includeComments: true,
      customPatterns: "dist/\nsecret.env\ndist/",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.fileName).toBe(".gitignore");
    expect(result.value.content.indexOf("# node")).toBeLessThan(
      result.value.content.indexOf("# java"),
    );
    expect(result.value.content.indexOf("# java")).toBeLessThan(
      result.value.content.indexOf("# rust"),
    );
    expect(result.value.content.match(/^dist\/$/gmu)).toHaveLength(1);
    expect(result.value.content).toContain("secret.env\n");
    expect(result.value).toMatchObject({
      presetCount: 3,
      customPatternCount: 3,
      duplicateCount: 3,
    });
  });

  it("normalizes newlines while preserving custom pattern whitespace", () => {
    const result = generateGitignore({
      version: 1,
      presets: [],
      includeComments: false,
      customPatterns: " leading\r\ntrailing \r!keep",
    });
    expect(result.ok && result.value.content).toBe(
      " leading\ntrailing \n!keep\n",
    );
  });

  it("covers every built-in preset", () => {
    for (const preset of gitignorePresetIds) {
      expect(
        generateGitignore({
          version: 1,
          presets: [preset],
          includeComments: true,
          customPatterns: "",
        }).ok,
      ).toBe(true);
    }
  });

  it.each([
    [
      { version: 1, presets: [], includeComments: true, customPatterns: "" },
      "EMPTY_INPUT",
    ],
    [
      {
        version: 1,
        presets: ["unknown"],
        includeComments: true,
        customPatterns: "",
      },
      "INVALID_INPUT",
    ],
    [
      {
        version: 1,
        presets: [],
        includeComments: true,
        customPatterns: "bad\0rule",
      },
      "INVALID_INPUT",
    ],
    [
      {
        version: 1,
        presets: [],
        includeComments: true,
        customPatterns: "a".repeat(513),
      },
      "LIMIT_EXCEEDED",
    ],
    [
      {
        version: 1,
        presets: [],
        includeComments: true,
        customPatterns: Array.from(
          { length: 501 },
          (_, index) => `line-${index}`,
        ).join("\n"),
      },
      "LIMIT_EXCEEDED",
    ],
    [
      {
        version: 1,
        presets: [],
        includeComments: true,
        customPatterns: "é".repeat(32_769),
      },
      "LIMIT_EXCEEDED",
    ],
  ] as const)("returns stable errors", (request, code) => {
    expect(generateGitignore(request as never)).toMatchObject({
      ok: false,
      error: { code },
    });
  });
});
