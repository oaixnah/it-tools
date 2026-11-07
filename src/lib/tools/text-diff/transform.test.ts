import { describe, expect, it } from "vitest";
import { executeTextDiff } from "./transform";

describe("executeTextDiff", () => {
  it("creates line segments, a summary, and an exact patch", () => {
    const result = executeTextDiff({
      left: "one\ntwo\n",
      right: "one\nthree\nadded\n",
      leftFileName: "before.txt",
      rightFileName: "after.txt",
      granularity: "line",
      ignoreWhitespace: false,
      ignoreCase: false,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.summary).toMatchObject({ changed: 1, added: 1 });
    expect(result.value.segments).toEqual(
      expect.arrayContaining([
        { kind: "removed", value: "two\n" },
        { kind: "added", value: "three\n" },
      ]),
    );
    expect(result.value.patch).toContain("--- before.txt");
    expect(result.value.patch).toContain("+three");
  });

  it("supports word differences and ignore options", () => {
    const word = executeTextDiff({
      left: "Hello brave world",
      right: "hello bright world",
      granularity: "word",
      ignoreWhitespace: false,
      ignoreCase: true,
    });
    expect(word.ok).toBe(true);
    if (word.ok) {
      expect(
        word.value.segments.some(({ value }) => value.includes("bright")),
      ).toBe(true);
    }
    const lines = executeTextDiff({
      left: "ONE  \r\nTwo\r\n",
      right: "one\nTwo\n",
      granularity: "line",
      ignoreWhitespace: true,
      ignoreCase: true,
    });
    expect(lines.ok && lines.value.summary.changed).toBe(0);
    expect(lines.ok && lines.value.patch).toContain("-ONE");
  });

  it("allows empty sides and rejects binary content", () => {
    const empty = executeTextDiff({
      left: "",
      right: "new\n",
      granularity: "line",
      ignoreWhitespace: false,
      ignoreCase: false,
    });
    expect(empty.ok && empty.value.summary.added).toBe(1);
    const binary = executeTextDiff({
      left: "a\0",
      right: "a",
      granularity: "line",
      ignoreWhitespace: false,
      ignoreCase: false,
    });
    expect(!binary.ok && binary.error.code).toBe("INVALID_INPUT");
  });
});
