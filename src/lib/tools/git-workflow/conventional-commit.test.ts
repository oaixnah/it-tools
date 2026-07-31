import { describe, expect, it } from "vitest";

import { validateConventionalCommit } from "./conventional-commit";
import {
  conventionalCommitTypes,
  maximumGitWorkflowInputBytes,
  maximumGitWorkflowLineBytes,
  maximumGitWorkflowLines,
  maximumGitWorkflowOutputBytes,
} from "./types";

describe("validateConventionalCommit", () => {
  it("parses a complete message with body, breaking change, and footer", () => {
    const result = validateConventionalCommit(
      [
        "feat(parser)!: accept Unicode scopes",
        "",
        "Keep the parser deterministic.",
        "",
        "BREAKING CHANGE: old scope rules no longer apply",
        "Refs: #42",
      ].join("\n"),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      valid: true,
      parsed: {
        type: "feat",
        scope: "parser",
        breaking: true,
        description: "accept Unicode scopes",
        body: "Keep the parser deterministic.",
        footers: [
          {
            token: "BREAKING CHANGE",
            value: "old scope rules no longer apply",
            line: 5,
          },
          { token: "Refs", value: "#42", line: 6 },
        ],
      },
      summary: { errors: 0, warnings: 0 },
    });
    expect(result.value.artifact.fileName).toBe(
      "conventional-commit-report.json",
    );
    expect(JSON.parse(result.value.artifact.content)).toMatchObject({
      schemaVersion: 1,
      valid: true,
    });
  });

  it.each(conventionalCommitTypes)("accepts the built-in %s type", (type) => {
    const result = validateConventionalCommit(`${type}: update behavior`);
    expect(result.ok && result.value.valid).toBe(true);
  });

  it("returns structured errors for unsupported types and malformed headers", () => {
    const unsupported = validateConventionalCommit("feature: add parser");
    const malformed = validateConventionalCommit("Feat(parser) add parser");
    expect(unsupported.ok && unsupported.value).toMatchObject({
      valid: false,
      diagnostics: [{ code: "UNSUPPORTED_TYPE", severity: "error" }],
    });
    expect(malformed.ok && malformed.value).toMatchObject({
      valid: false,
      parsed: null,
      diagnostics: [{ code: "INVALID_HEADER", line: 1, column: 1 }],
    });
  });

  it("diagnoses separators, duplicate and empty footers, and style warnings", () => {
    const result = validateConventionalCommit(
      [
        `fix!: ${"x".repeat(105)}.`,
        "body without separator",
        "",
        "Refs: #1",
        "Refs: #2",
        "Acked-by: ",
      ].join("\n"),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.valid).toBe(false);
    expect(result.value.diagnostics.map((item) => item.code)).toEqual([
      "HEADER_TOO_LONG",
      "DESCRIPTION_TOO_LONG",
      "DESCRIPTION_TRAILING_PERIOD",
      "MISSING_BLANK_LINE",
      "DUPLICATE_FOOTER",
      "EMPTY_FOOTER_VALUE",
      "BREAKING_DETAIL_MISSING",
    ]);
  });

  it("normalizes CRLF while keeping deterministic line locations", () => {
    const result = validateConventionalCommit(
      "fix(ui): align button\r\n\r\nBody.\r\n\r\nRefs: #8\r\n",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.parsed?.body).toBe("Body.");
    expect(result.value.parsed?.footers[0]?.line).toBe(5);
  });

  it("rejects empty, non-text, NUL, input, line-count, and line-byte limits", () => {
    const cases: unknown[] = [
      "",
      42,
      "fix: hidden\0value",
      `fix: ${"x".repeat(maximumGitWorkflowInputBytes)}`,
      Array.from({ length: maximumGitWorkflowLines + 1 }, () => "x").join("\n"),
      `fix: ${"界".repeat(Math.ceil(maximumGitWorkflowLineBytes / 3) + 1)}`,
    ];
    for (const input of cases)
      expect(validateConventionalCommit(input).ok).toBe(false);
  });

  it("keeps reports within the governed output limit", () => {
    const result = validateConventionalCommit("docs: document validator");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.artifact.outputBytes).toBeLessThanOrEqual(
      maximumGitWorkflowOutputBytes,
    );
  });
});
