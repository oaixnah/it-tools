import { describe, expect, it } from "vitest";

import {
  inspectDotenv,
  maximumDotenvInputBytes,
  redactDotenvInspection,
} from "./transform";

function valueOf(source: string) {
  const result = inspectDotenv(source);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("inspectDotenv", () => {
  it("parses comments, export prefixes, CRLF, quotes, escapes, and inline comments", () => {
    const result = valueOf(
      [
        "# deployment config",
        "export APP_NAME = demo # public label",
        "SINGLE='literal # value'",
        'DOUBLE="line\\nvalue and \\"quote\\"" # note',
        "DOTTED.KEY=value",
        "",
      ].join("\r\n"),
    );

    expect(result.entries).toEqual([
      expect.objectContaining({
        key: "APP_NAME",
        value: "demo",
        exported: true,
        quote: "none",
        line: 2,
      }),
      expect.objectContaining({
        key: "SINGLE",
        value: "literal # value",
        exported: false,
        quote: "single",
      }),
      expect.objectContaining({
        key: "DOUBLE",
        value: 'line\nvalue and "quote"',
        quote: "double",
      }),
      expect.objectContaining({ key: "DOTTED.KEY", value: "value" }),
    ]);
    expect(result.summary).toEqual({
      total: 0,
      errors: 0,
      warnings: 0,
      info: 0,
    });
  });

  it("collects stable diagnostics for malformed lines, keys, duplicates, empty values, and quotes", () => {
    const result = valueOf(
      [
        "NO_EQUALS",
        "1INVALID=value",
        "DUPLICATE=first",
        "duplicate=second",
        "EMPTY=",
        'UNCLOSED="value',
        "TRAILING='value' extra",
      ].join("\n"),
    );

    expect(
      result.diagnostics.map(({ code, severity, location }) => ({
        code,
        severity,
        location,
      })),
    ).toEqual([
      {
        code: "DOTENV_INVALID_LINE",
        severity: "error",
        location: { line: 1, column: 1, endColumn: 10 },
      },
      {
        code: "DOTENV_INVALID_KEY",
        severity: "error",
        location: { line: 2, column: 1, endColumn: 9 },
      },
      {
        code: "DOTENV_DUPLICATE_KEY",
        severity: "warning",
        location: { line: 4, column: 1, endColumn: 10 },
      },
      {
        code: "DOTENV_EMPTY_VALUE",
        severity: "warning",
        location: { line: 5, column: 1, endColumn: 6 },
      },
      {
        code: "DOTENV_UNCLOSED_QUOTE",
        severity: "error",
        location: { line: 6, column: 10, endColumn: 16 },
      },
      {
        code: "DOTENV_TRAILING_CONTENT",
        severity: "error",
        location: { line: 7, column: 10, endColumn: 23 },
      },
    ]);
    expect(result.summary).toEqual({
      total: 6,
      errors: 4,
      warnings: 2,
      info: 0,
    });
  });

  it("flags explainable secret names and private-key markers", () => {
    const result = valueOf(
      [
        "PUBLIC_URL=https://example.test",
        "GITHUB_TOKEN=token-value",
        "SIGNING_MATERIAL='-----BEGIN PRIVATE KEY-----'",
      ].join("\n"),
    );

    expect(result.entries.map((entry) => entry.sensitive)).toEqual([
      false,
      true,
      true,
    ]);
    expect(
      result.diagnostics.filter(
        (item) => item.code === "DOTENV_SENSITIVE_VALUE",
      ),
    ).toHaveLength(2);
  });

  it("never puts any raw value in reports or redacted snapshots", () => {
    const result = valueOf(
      [
        "PUBLIC_NAME=ordinary-visible-value",
        "CLIENT_SECRET=extremely-private-value",
      ].join("\n"),
    );
    const redacted = redactDotenvInspection(result);
    const serialized = JSON.stringify(redacted);

    expect(result.report).toContain("PUBLIC_NAME=[REDACTED]");
    expect(result.report).toContain("CLIENT_SECRET=[REDACTED]");
    expect(result.report).not.toContain("ordinary-visible-value");
    expect(result.report).not.toContain("extremely-private-value");
    expect(serialized).not.toContain("ordinary-visible-value");
    expect(serialized).not.toContain("extremely-private-value");
    expect(redacted.entries.every((entry) => !("value" in entry))).toBe(true);
  });

  it("rejects empty, non-text, NUL, and oversized input", () => {
    expect(inspectDotenv("")).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "EMPTY_INPUT", path: "source" }),
    });
    expect(inspectDotenv(null)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "INVALID_INPUT" }),
    });
    expect(inspectDotenv("A=\0")).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "INVALID_INPUT" }),
    });
    expect(inspectDotenv(`A=${"界".repeat(maximumDotenvInputBytes)}`)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "LIMIT_EXCEEDED" }),
    });
  });

  it("reports a comment-only file without treating comments as assignments", () => {
    const result = valueOf("# only a comment");

    expect(result.entries).toEqual([]);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        code: "DOTENV_NO_ENTRIES",
        severity: "error",
        location: { line: 1, column: 1, endColumn: 1 },
      }),
    ]);
  });
});
