import type { ToolExecutionResult } from "@/lib/tools/types";

import type { HttpField, HttpFieldSection } from "./types";

export const maximumHttpInputBytes = 256 * 1024;
export const maximumHttpFieldLines = 1_000;
export const maximumHttpFieldLineLength = 16 * 1024;

const fieldNamePattern = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/u;
const startLinePattern =
  /^(?:HTTP\/\d(?:\.\d)?\s+\d{3}(?:\s+.*)?|[A-Z]+\s+\S+\s+HTTP\/\d(?:\.\d)?)$/u;

function hasDisallowedControl(value: string) {
  return [...value].some((character) => {
    const code = character.charCodeAt(0);
    return code === 0x7f || (code >= 0x00 && code <= 0x1f && code !== 0x09);
  });
}

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  path = "headers",
  line?: number,
): ToolExecutionResult<HttpFieldSection> {
  return {
    ok: false,
    error: {
      code,
      message,
      path,
      ...(line ? { location: { line, column: 1 } } : {}),
    },
  };
}

export function getHttpFields(
  section: HttpFieldSection,
  name: string,
): HttpField[] {
  const lowerName = name.toLowerCase();
  return section.fields.filter((field) => field.lowerName === lowerName);
}

export function parseHttpFieldSection(
  input: unknown,
): ToolExecutionResult<HttpFieldSection> {
  if (typeof input !== "string" || input.trim() === "") {
    return failure("EMPTY_INPUT", "Enter an HTTP field section.");
  }
  if (new TextEncoder().encode(input).byteLength > maximumHttpInputBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      `HTTP input cannot exceed ${maximumHttpInputBytes} bytes.`,
    );
  }
  if (input.includes("\0")) {
    return failure("INVALID_INPUT", "HTTP input cannot contain NUL bytes.");
  }

  const lines = input.replace(/\r\n/gu, "\n").split("\n");
  while (lines.at(-1) === "") lines.pop();
  if (lines.length > maximumHttpFieldLines + 1) {
    return failure(
      "LIMIT_EXCEEDED",
      `HTTP input cannot exceed ${maximumHttpFieldLines} field lines.`,
    );
  }

  let startLine: string | null = null;
  let offset = 0;
  if (lines[0] && !lines[0].includes(":") && startLinePattern.test(lines[0])) {
    startLine = lines[0];
    offset = 1;
  }

  const fields: HttpField[] = [];
  const warnings: HttpFieldSection["warnings"] = [];
  for (let index = offset; index < lines.length; index += 1) {
    const lineNumber = index + 1;
    const line = lines[index]!;
    if (line === "") {
      warnings.push({
        code: "BODY_IGNORED",
        message: "Content after the first empty line was ignored.",
        path: `headers.${lineNumber}`,
      });
      break;
    }
    if (line.length > maximumHttpFieldLineLength) {
      return failure(
        "LIMIT_EXCEEDED",
        `HTTP field lines cannot exceed ${maximumHttpFieldLineLength} characters.`,
        "headers",
        lineNumber,
      );
    }
    if (/^[ \t]/u.test(line)) {
      return failure(
        "INVALID_INPUT",
        "Obsolete folded field lines are not accepted.",
        "headers",
        lineNumber,
      );
    }
    const separator = line.indexOf(":");
    if (separator <= 0) {
      return failure(
        "INVALID_INPUT",
        "Each HTTP field line must contain a field name and colon.",
        "headers",
        lineNumber,
      );
    }
    const name = line.slice(0, separator);
    if (!fieldNamePattern.test(name)) {
      return failure(
        "INVALID_INPUT",
        "HTTP field names must use token characters.",
        "headers",
        lineNumber,
      );
    }
    const value = line.slice(separator + 1).trim();
    if (hasDisallowedControl(value)) {
      return failure(
        "INVALID_INPUT",
        "HTTP field values cannot contain control characters.",
        "headers",
        lineNumber,
      );
    }
    fields.push({
      name,
      lowerName: name.toLowerCase(),
      value,
      line: lineNumber,
    });
  }

  if (fields.length === 0) {
    return failure("EMPTY_INPUT", "Enter at least one HTTP field.");
  }

  const counts = new Map<string, number>();
  for (const field of fields) {
    counts.set(field.lowerName, (counts.get(field.lowerName) ?? 0) + 1);
  }
  for (const [name, count] of counts) {
    if (count > 1 && name !== "set-cookie") {
      warnings.push({
        code: "REPEATED_FIELD",
        message: `${name} appears ${count} times; order was preserved.`,
        path: name,
      });
    }
  }
  return { ok: true, value: { startLine, fields, warnings } };
}
