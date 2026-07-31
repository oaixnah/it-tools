import { describe, expect, it } from "vitest";

import { buildCommitMessage } from "./commit-message-builder";
import {
  conventionalCommitTypes,
  maximumGitWorkflowInputBytes,
  maximumGitWorkflowLineBytes,
  maximumGitWorkflowLines,
  type CommitMessageBuilderRequest,
} from "./types";

function request(
  patch: Partial<CommitMessageBuilderRequest> = {},
): CommitMessageBuilderRequest {
  return {
    schemaVersion: 1,
    type: "feat",
    scope: "parser",
    breaking: false,
    description: "add deterministic parsing",
    body: "Preserve the original order.",
    breakingDescription: "",
    footers: [{ token: "Refs", value: "#42" }],
    ...patch,
  };
}

describe("buildCommitMessage", () => {
  it.each(conventionalCommitTypes)(
    "builds and validates %s messages",
    (type) => {
      const result = buildCommitMessage(request({ type }));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.validation.valid).toBe(true);
      expect(result.value.validation.summary).toEqual({
        errors: 0,
        warnings: 0,
      });
      expect(result.value.message).toContain(`${type}(parser): add`);
    },
  );

  it("builds body, breaking detail, and ordered footers", () => {
    const result = buildCommitMessage(
      request({
        breaking: true,
        body: "First line.\r\nSecond line.",
        breakingDescription: "remove the legacy format",
        footers: [
          { token: "Refs", value: "#42" },
          { token: "Reviewed-by", value: "Local User" },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.message).toBe(
      [
        "feat(parser)!: add deterministic parsing",
        "",
        "First line.\nSecond line.",
        "",
        "BREAKING CHANGE: remove the legacy format",
        "Refs: #42",
        "Reviewed-by: Local User",
        "",
      ].join("\n"),
    );
    expect(result.value.artifact).toMatchObject({
      kind: "commit-message",
      fileName: "commit-message.txt",
    });
  });

  it("supports a minimal message", () => {
    const result = buildCommitMessage(
      request({ scope: "", body: "", footers: [] }),
    );
    expect(result.ok && result.value.message).toBe(
      "feat: add deterministic parsing\n",
    );
  });

  it.each([
    ["type", request({ type: "feature" as "feat" })],
    ["scope", request({ scope: "Bad Scope" })],
    ["description", request({ description: "" })],
    ["description", request({ description: "ends with a period." })],
    ["breakingDescription", request({ breaking: true })],
    [
      "footers.0.token",
      request({ footers: [{ token: "Bad token", value: "x" }] }),
    ],
    ["footers.0.value", request({ footers: [{ token: "Refs", value: "" }] })],
  ])("rejects invalid %s input", (path, input) => {
    const result = buildCommitMessage(input);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.path).toBe(path);
  });

  it("rejects duplicate footer tokens", () => {
    const result = buildCommitMessage(
      request({
        footers: [
          { token: "Refs", value: "#1" },
          { token: "refs", value: "#2" },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.path).toBe("footers.1.token");
  });

  it("rejects ambiguous final body blocks", () => {
    const result = buildCommitMessage(
      request({ body: "Refs: #42", footers: [] }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.path).toBe("body");
  });

  it("rejects NUL and oversized lines", () => {
    const nul = buildCommitMessage(request({ body: "a\0b" }));
    expect(nul.ok).toBe(false);
    const longLine = buildCommitMessage(
      request({ body: "x".repeat(maximumGitWorkflowLineBytes + 1) }),
    );
    expect(longLine.ok).toBe(false);
    if (!longLine.ok) expect(longLine.error.code).toBe("LIMIT_EXCEEDED");
  });

  it("enforces footer, line, and aggregate byte limits", () => {
    const footers = buildCommitMessage(
      request({
        footers: Array.from({ length: 101 }, (_, index) => ({
          token: `Ref${index}`,
          value: "x",
        })),
      }),
    );
    expect(footers.ok).toBe(false);
    const lines = buildCommitMessage(
      request({ body: Array(maximumGitWorkflowLines).fill("x").join("\n") }),
    );
    expect(lines.ok).toBe(false);
    const bytes = buildCommitMessage(
      request({
        body: Array(140).fill("x".repeat(500)).join("\n"),
      }),
    );
    expect(bytes.ok).toBe(false);
    if (!bytes.ok) {
      expect(bytes.error.code).toBe("LIMIT_EXCEEDED");
      expect(maximumGitWorkflowInputBytes).toBe(65_536);
    }
  });

  it("rejects malformed requests", () => {
    expect(buildCommitMessage(null).ok).toBe(false);
    expect(buildCommitMessage({ schemaVersion: 2 }).ok).toBe(false);
  });
});
