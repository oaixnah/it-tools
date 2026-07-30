import { describe, expect, it } from "vitest";

import { executePromptDiff } from "./prompt-diff";
import { promptDiffMaxUtf8BytesPerSide } from "./prompt-diff-types";

function request(
  overrides: Partial<Parameters<typeof executePromptDiff>[0]> = {},
) {
  return {
    task: "prompt-diff" as const,
    left: "You are concise.\r\nReturn JSON.\r\n",
    right: "You are very concise.\nReturn valid JSON.\n",
    granularity: "line" as const,
    ignoreWhitespace: false,
    normalizeLineEndings: true,
    ...overrides,
  };
}

describe("Prompt Diff", () => {
  it("creates stable line segments, metrics, and a content-free report", () => {
    const result = executePromptDiff(request());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.summary).toMatchObject({ changed: 2 });
    expect(result.value.left).toEqual({
      characters: 32,
      utf8Bytes: 32,
      lines: 3,
    });
    expect(result.value.right.lines).toBe(3);
    expect(result.value.segments).toEqual(
      expect.arrayContaining([
        { kind: "removed", value: "You are concise.\n" },
        { kind: "added", value: "You are very concise.\n" },
      ]),
    );
    expect(result.value.reportJson).toContain('"contentIncluded": false');
    expect(result.value.reportJson).not.toContain("Return JSON");
    expect(result.value.reportJson).not.toContain("Return valid JSON");
  });

  it("supports word-level comparison and explicit whitespace handling", () => {
    const exact = executePromptDiff(
      request({
        left: "Return JSON now",
        right: "Return   JSON later",
        granularity: "word",
        normalizeLineEndings: false,
      }),
    );
    expect(exact.ok).toBe(true);
    if (exact.ok) {
      expect(exact.value.segments).toEqual(
        expect.arrayContaining([{ kind: "removed", value: " " }]),
      );
    }

    const ignored = executePromptDiff(
      request({
        left: "Return JSON",
        right: "Return   JSON",
        granularity: "word",
        ignoreWhitespace: true,
      }),
    );
    expect(ignored.ok && ignored.value.summary.changed).toBe(0);
  });

  it("makes line-ending normalization an explicit behavior", () => {
    const normalized = executePromptDiff(
      request({ left: "a\r\n", right: "a\n", normalizeLineEndings: true }),
    );
    expect(normalized.ok && normalized.value.summary.changed).toBe(0);

    const exact = executePromptDiff(
      request({ left: "a\r\n", right: "a\n", normalizeLineEndings: false }),
    );
    expect(exact.ok && exact.value.summary.changed).toBe(1);
  });

  it("rejects empty, binary, and per-side over-limit input", () => {
    expect(executePromptDiff(request({ left: "", right: "" }))).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT" },
    });
    expect(executePromptDiff(request({ left: "a\0" }))).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "left" },
    });
    expect(
      executePromptDiff(
        request({ right: "a".repeat(promptDiffMaxUtf8BytesPerSide + 1) }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "right" },
    });
  });
});
