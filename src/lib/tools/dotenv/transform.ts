import {
  buildRedactedConfigReport,
  summarizeConfigDiagnostics,
} from "@/lib/tools/config-diagnostics/report";
import { maximumConfigInputBytes } from "@/lib/tools/config-diagnostics/file";
import type { ConfigDiagnostic } from "@/lib/tools/config-diagnostics/types";
import type { ToolExecutionResult } from "@/lib/tools/types";

import type {
  DotenvEntry,
  DotenvInspection,
  DotenvQuoteStyle,
  RedactedDotenvInspection,
} from "./types";

export const maximumDotenvInputBytes = maximumConfigInputBytes;

const keyPattern = /^[A-Za-z_][A-Za-z0-9_.-]*$/u;
const sensitiveKeyPattern =
  /(?:^|[_.-])(?:SECRET|TOKEN|PASSWORD|PASSWD|PWD|PRIVATE_KEY|API_KEY|ACCESS_KEY|CLIENT_SECRET|AUTHORIZATION|CREDENTIALS?|COOKIE|SESSION|DATABASE_URL|DB_URL)(?:$|[_.-])/iu;
const privateKeyPattern = /-----BEGIN(?: [A-Z0-9]+)? PRIVATE KEY-----/iu;

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
): ToolExecutionResult<DotenvInspection> {
  return { ok: false, error: { code, message, path: "source" } };
}

function diagnostic(
  code: string,
  severity: ConfigDiagnostic["severity"],
  message: string,
  line: number,
  column: number,
  endColumn: number,
  path?: string,
): ConfigDiagnostic {
  return {
    code,
    severity,
    message,
    location: { line, column, endColumn },
    ...(path ? { path } : {}),
  };
}

function findInlineComment(value: string) {
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] === "#" && index > 0 && /\s/u.test(value[index - 1]!)) {
      return index;
    }
  }
  return -1;
}

function decodeDoubleQuoted(value: string) {
  let output = "";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index]!;
    if (character !== "\\") {
      output += character;
      continue;
    }
    const next = value[index + 1];
    if (next === undefined) {
      output += "\\";
      continue;
    }
    index += 1;
    if (next === "n") output += "\n";
    else if (next === "r") output += "\r";
    else if (next === "t") output += "\t";
    else if (next === '"' || next === "\\") output += next;
    else output += `\\${next}`;
  }
  return output;
}

function quotedValue(
  raw: string,
  quote: "'" | '"',
):
  | { ok: true; value: string; quote: DotenvQuoteStyle }
  | { ok: false; reason: "unclosed" | "trailing"; column: number } {
  let closing = -1;
  for (let index = 1; index < raw.length; index += 1) {
    if (raw[index] !== quote) continue;
    if (quote === '"') {
      let slashCount = 0;
      for (
        let slash = index - 1;
        slash >= 0 && raw[slash] === "\\";
        slash -= 1
      ) {
        slashCount += 1;
      }
      if (slashCount % 2 === 1) continue;
    }
    closing = index;
    break;
  }
  if (closing < 0) {
    return { ok: false, reason: "unclosed", column: raw.length + 1 };
  }
  const tail = raw.slice(closing + 1).trimStart();
  if (tail !== "" && !tail.startsWith("#")) {
    return {
      ok: false,
      reason: "trailing",
      column: closing + 2,
    };
  }
  const inner = raw.slice(1, closing);
  return {
    ok: true,
    value: quote === '"' ? decodeDoubleQuoted(inner) : inner,
    quote: quote === '"' ? "double" : "single",
  };
}

function parseValue(raw: string) {
  const leadingWhitespace = raw.length - raw.trimStart().length;
  const value = raw.trimStart();
  if (value.startsWith('"') || value.startsWith("'")) {
    const parsed = quotedValue(value, value[0] as "'" | '"');
    return { ...parsed, offset: leadingWhitespace };
  }
  const comment = findInlineComment(value);
  return {
    ok: true as const,
    value: (comment < 0 ? value : value.slice(0, comment)).trimEnd(),
    quote: "none" as const,
    offset: leadingWhitespace,
  };
}

function isSensitiveEntry(key: string, value: string) {
  return sensitiveKeyPattern.test(key) || privateKeyPattern.test(value);
}

function buildInspection(
  entries: DotenvEntry[],
  diagnostics: ConfigDiagnostic[],
): DotenvInspection {
  const summary = summarizeConfigDiagnostics(diagnostics);
  const report = buildRedactedConfigReport({
    title: ".env Inspection",
    itemLabel: "Entries",
    items: entries.map((entry) => ({
      label: entry.key,
      line: entry.line,
      annotations: [
        ...(entry.exported ? ["export"] : []),
        ...(entry.sensitive ? ["sensitive"] : []),
        ...(entry.quote !== "none" ? [`${entry.quote}-quoted`] : []),
      ],
    })),
    diagnostics,
    summary,
  });
  return { entries, diagnostics, summary, report };
}

export function redactDotenvInspection(
  inspection: DotenvInspection,
): RedactedDotenvInspection {
  return {
    entries: inspection.entries.map(({ value: _value, ...entry }) => entry),
    diagnostics: inspection.diagnostics.map((item) => ({
      ...item,
      ...(item.location ? { location: { ...item.location } } : {}),
    })),
    summary: { ...inspection.summary },
    report: inspection.report,
  };
}

export function inspectDotenv(
  input: unknown,
): ToolExecutionResult<DotenvInspection> {
  if (typeof input !== "string") {
    return failure("INVALID_INPUT", ".env input must be text.");
  }
  if (input.trim() === "") {
    return failure("EMPTY_INPUT", "Enter .env content to inspect.");
  }
  if (new TextEncoder().encode(input).byteLength > maximumDotenvInputBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      `.env input cannot exceed ${maximumDotenvInputBytes} bytes.`,
    );
  }
  if (input.includes("\0")) {
    return failure("INVALID_INPUT", ".env input cannot contain NUL bytes.");
  }

  const lines = input.replace(/\r\n?/gu, "\n").split("\n");
  const entries: DotenvEntry[] = [];
  const diagnostics: ConfigDiagnostic[] = [];
  const firstLines = new Map<string, number>();

  for (let index = 0; index < lines.length; index += 1) {
    const lineNumber = index + 1;
    const sourceLine = lines[index]!;
    const trimmed = sourceLine.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;

    const leadingWhitespace = sourceLine.length - sourceLine.trimStart().length;
    let body = sourceLine.trimStart();
    let exported = false;
    const exportMatch = /^export\s+/u.exec(body);
    if (exportMatch) {
      exported = true;
      body = body.slice(exportMatch[0].length);
    }

    const separator = body.indexOf("=");
    if (separator < 0) {
      diagnostics.push(
        diagnostic(
          "DOTENV_INVALID_LINE",
          "error",
          "Assignments require an equals sign.",
          lineNumber,
          leadingWhitespace + 1,
          sourceLine.length + 1,
          `lines.${lineNumber}`,
        ),
      );
      continue;
    }

    const rawKey = body.slice(0, separator);
    const key = rawKey.trim();
    const keyLeadingWhitespace = rawKey.length - rawKey.trimStart().length;
    const keyColumn =
      leadingWhitespace +
      (exported ? (exportMatch?.[0].length ?? 0) : 0) +
      keyLeadingWhitespace +
      1;
    if (!keyPattern.test(key)) {
      diagnostics.push(
        diagnostic(
          "DOTENV_INVALID_KEY",
          "error",
          key
            ? `Invalid environment variable name "${key}".`
            : "Environment variable names cannot be empty.",
          lineNumber,
          keyColumn,
          keyColumn + Math.max(key.length, 1),
          `lines.${lineNumber}`,
        ),
      );
      continue;
    }

    const rawValue = body.slice(separator + 1);
    const parsed = parseValue(rawValue);
    if (!parsed.ok) {
      const valueColumn =
        leadingWhitespace +
        (exported ? (exportMatch?.[0].length ?? 0) : 0) +
        separator +
        2 +
        parsed.offset;
      diagnostics.push(
        diagnostic(
          parsed.reason === "unclosed"
            ? "DOTENV_UNCLOSED_QUOTE"
            : "DOTENV_TRAILING_CONTENT",
          "error",
          parsed.reason === "unclosed"
            ? "Quoted values must close on the same line."
            : "Only whitespace or a comment may follow a quoted value.",
          lineNumber,
          valueColumn,
          sourceLine.length + 1,
          `entries.${key}`,
        ),
      );
      continue;
    }

    const sensitive = isSensitiveEntry(key, parsed.value);
    const entry: DotenvEntry = {
      key,
      value: parsed.value,
      line: lineNumber,
      column: keyColumn,
      exported,
      quote: parsed.quote,
      sensitive,
    };
    entries.push(entry);

    const normalizedKey = key.toUpperCase();
    const firstLine = firstLines.get(normalizedKey);
    if (firstLine !== undefined) {
      diagnostics.push(
        diagnostic(
          "DOTENV_DUPLICATE_KEY",
          "warning",
          `${key} repeats an assignment from line ${firstLine}; later dotenv loaders commonly use the last value.`,
          lineNumber,
          keyColumn,
          keyColumn + key.length,
          `entries.${key}`,
        ),
      );
    } else {
      firstLines.set(normalizedKey, lineNumber);
    }
    if (parsed.value === "") {
      diagnostics.push(
        diagnostic(
          "DOTENV_EMPTY_VALUE",
          "warning",
          `${key} has an empty value.`,
          lineNumber,
          keyColumn,
          keyColumn + key.length,
          `entries.${key}`,
        ),
      );
    }
    if (sensitive) {
      diagnostics.push(
        diagnostic(
          "DOTENV_SENSITIVE_VALUE",
          "info",
          `${key} may contain sensitive configuration and is always redacted from reports.`,
          lineNumber,
          keyColumn,
          keyColumn + key.length,
          `entries.${key}`,
        ),
      );
    }
  }

  if (entries.length === 0 && diagnostics.length === 0) {
    diagnostics.push(
      diagnostic(
        "DOTENV_NO_ENTRIES",
        "error",
        "No environment variable assignments were found.",
        1,
        1,
        1,
        "source",
      ),
    );
  }
  return { ok: true, value: buildInspection(entries, diagnostics) };
}
