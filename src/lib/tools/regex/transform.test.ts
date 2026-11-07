import { describe, expect, it } from "vitest";
import { executeRegex } from "./transform";
import { maxRegexMatches } from "./types";

describe("executeRegex", () => {
  it("returns numbered and named captures and replacement output", () => {
    const result = executeRegex({
      pattern: String.raw`(?<user>[\w.-]+)@(\w+\.\w+)`,
      flags: "gi",
      text: "Ada@example.com and linus@example.org",
      replacement: "$<user> at $2",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.matches).toHaveLength(2);
    expect(result.value.matches[0]).toMatchObject({
      index: 0,
      value: "Ada@example.com",
      captures: expect.arrayContaining([
        { key: "1", value: "Ada" },
        { key: "2", value: "example.com" },
        { key: "user", value: "Ada" },
      ]),
    });
    expect(result.value.replaced).toContain("Ada at example.com");
  });

  it("handles Unicode zero-width global matches without looping", () => {
    const result = executeRegex({
      pattern: "(?=😀)",
      flags: "gu",
      text: "😀😀",
      replacement: "|",
    });
    expect(result.ok && result.value.matches.map(({ index }) => index)).toEqual(
      [0, 2],
    );
  });

  it("rejects empty, malformed, duplicate, and unsupported expressions", () => {
    for (const request of [
      { pattern: "", flags: "g" },
      { pattern: "(", flags: "g" },
      { pattern: "a", flags: "gg" },
      { pattern: "a", flags: "v" },
    ]) {
      expect(executeRegex({ ...request, text: "a", replacement: "b" }).ok).toBe(
        false,
      );
    }
  });

  it("enforces the match and binary input limits", () => {
    const tooMany = executeRegex({
      pattern: "(?=a)",
      flags: "g",
      text: "a".repeat(maxRegexMatches + 1),
      replacement: "",
    });
    expect(!tooMany.ok && tooMany.error.code).toBe("LIMIT_EXCEEDED");
    const binary = executeRegex({
      pattern: "a",
      flags: "g",
      text: "a\0b",
      replacement: "",
    });
    expect(!binary.ok && binary.error.code).toBe("INVALID_INPUT");
  });
});
