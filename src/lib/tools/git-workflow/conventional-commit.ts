import type { ToolExecutionResult } from "@/lib/tools/types";
import { failGitWorkflow, gitWorkflowTextEncoder } from "./shared";
import {
  conventionalCommitTypes,
  maximumGitWorkflowFooters,
  maximumGitWorkflowInputBytes,
  maximumGitWorkflowLineBytes,
  maximumGitWorkflowLines,
  maximumGitWorkflowOutputBytes,
  type ConventionalCommitFooter,
  type ConventionalCommitValidation,
  type GitWorkflowDiagnostic,
  type GitWorkflowDiagnosticSeverity,
  type ParsedConventionalCommit,
} from "./types";

const headerPattern =
  /^([a-z][a-z0-9-]*)(?:\(([a-z0-9][a-z0-9._/-]{0,31})\))?(!)?: (.+)$/u;
const footerPattern = /^(BREAKING CHANGE|[A-Za-z][A-Za-z0-9-]*)(?:: | #)(.*)$/u;

function diagnostic(
  code: string,
  severity: GitWorkflowDiagnosticSeverity,
  message: string,
  path: string,
  line: number,
  column = 1,
): GitWorkflowDiagnostic {
  return { code, severity, message, path, line, column };
}

function measureInput(source: unknown) {
  if (typeof source !== "string")
    return failGitWorkflow(
      "INVALID_INPUT",
      "Commit message must be text.",
      "message",
    );
  if (source.trim() === "")
    return failGitWorkflow(
      "EMPTY_INPUT",
      "Enter a commit message to validate.",
      "message",
    );
  if (source.includes("\0"))
    return failGitWorkflow(
      "INVALID_INPUT",
      "Commit message cannot contain NUL bytes.",
      "message",
    );
  const inputBytes = gitWorkflowTextEncoder.encode(source).byteLength;
  if (inputBytes > maximumGitWorkflowInputBytes)
    return failGitWorkflow(
      "LIMIT_EXCEEDED",
      "Commit message cannot exceed 64 KiB.",
      "message",
    );
  const normalized = source.replace(/\r\n?/gu, "\n");
  const lines = normalized.split("\n");
  if (lines.length > maximumGitWorkflowLines)
    return failGitWorkflow(
      "LIMIT_EXCEEDED",
      "Commit message cannot exceed 1,000 lines.",
      "message",
    );
  const oversizedLine = lines.findIndex(
    (line) =>
      gitWorkflowTextEncoder.encode(line).byteLength >
      maximumGitWorkflowLineBytes,
  );
  if (oversizedLine >= 0)
    return failGitWorkflow(
      "LIMIT_EXCEEDED",
      `Commit message line ${oversizedLine + 1} cannot exceed 512 bytes.`,
      `lines.${oversizedLine}`,
    );
  return { ok: true as const, value: { inputBytes, lines } };
}

function parseFooters(
  lines: readonly string[],
  startIndex: number,
  diagnostics: GitWorkflowDiagnostic[],
) {
  if (lines.length <= startIndex) return { body: null, footers: [] };
  const content = lines.slice(startIndex);
  while (content.at(-1) === "") content.pop();
  let lastSeparator = -1;
  for (let index = content.length - 1; index >= 0; index -= 1) {
    if (content[index] === "") {
      lastSeparator = index;
      break;
    }
  }
  const candidateStart = lastSeparator + 1;
  const candidateLines = content.slice(candidateStart);
  const candidateMatches = candidateLines.map((line) =>
    line.match(footerPattern),
  );
  const allFooters =
    candidateLines.length > 0 && candidateMatches.every(Boolean);
  const footerMatches = allFooters ? candidateMatches : [];
  const bodyLines = allFooters
    ? lastSeparator >= 0
      ? content.slice(0, lastSeparator)
      : []
    : content;
  while (bodyLines.at(-1) === "") bodyLines.pop();

  const footers: ConventionalCommitFooter[] = footerMatches.map(
    (match, index) => ({
      token: match![1]!,
      value: match![2]!,
      line: startIndex + candidateStart + index + 1,
    }),
  );
  if (footers.length > maximumGitWorkflowFooters)
    diagnostics.push(
      diagnostic(
        "TOO_MANY_FOOTERS",
        "error",
        "Commit message cannot contain more than 100 footers.",
        "footers",
        footers[maximumGitWorkflowFooters]?.line ?? startIndex + 1,
      ),
    );
  const tokens = new Set<string>();
  for (const footer of footers.slice(0, maximumGitWorkflowFooters)) {
    if (footer.value === "")
      diagnostics.push(
        diagnostic(
          "EMPTY_FOOTER_VALUE",
          "error",
          `${footer.token} footer must have a value.`,
          "footers",
          footer.line,
        ),
      );
    const normalizedToken = footer.token.toLowerCase();
    if (tokens.has(normalizedToken))
      diagnostics.push(
        diagnostic(
          "DUPLICATE_FOOTER",
          "warning",
          `${footer.token} footer is duplicated.`,
          "footers",
          footer.line,
        ),
      );
    tokens.add(normalizedToken);
  }
  return {
    body: bodyLines.length ? bodyLines.join("\n") : null,
    footers: footers.slice(0, maximumGitWorkflowFooters),
  };
}

function reportFor(
  parsed: ParsedConventionalCommit | null,
  diagnostics: readonly GitWorkflowDiagnostic[],
  inputBytes: number,
) {
  const summary = {
    errors: diagnostics.filter((item) => item.severity === "error").length,
    warnings: diagnostics.filter((item) => item.severity === "warning").length,
  };
  const report = {
    schemaVersion: 1 as const,
    valid: summary.errors === 0,
    inputBytes,
    parsed,
    summary,
    diagnostics,
  };
  const content = `${JSON.stringify(report, null, 2)}\n`;
  const outputBytes = gitWorkflowTextEncoder.encode(content).byteLength;
  if (outputBytes > maximumGitWorkflowOutputBytes)
    return failGitWorkflow(
      "LIMIT_EXCEEDED",
      "Conventional Commit report cannot exceed 128 KiB.",
      "output",
    );
  return {
    ok: true as const,
    value: {
      schemaVersion: 1 as const,
      valid: report.valid,
      parsed,
      diagnostics: [...diagnostics],
      summary,
      artifact: {
        schemaVersion: 1 as const,
        kind: "validation-report" as const,
        content,
        fileName: "conventional-commit-report.json",
        inputBytes,
        outputBytes,
      },
    },
  };
}

export function validateConventionalCommit(
  source: unknown,
): ToolExecutionResult<ConventionalCommitValidation> {
  const measured = measureInput(source);
  if (!measured.ok) return { ok: false, error: measured.error };
  const { inputBytes, lines } = measured.value;
  const diagnostics: GitWorkflowDiagnostic[] = [];
  const header = lines[0]!;
  const match = header.match(headerPattern);
  if (!match) {
    diagnostics.push(
      diagnostic(
        "INVALID_HEADER",
        "error",
        "Header must use <type>[optional scope][!]: <description>.",
        "header",
        1,
      ),
    );
    return reportFor(null, diagnostics, inputBytes);
  }

  const [, type, scope, bang, description] = match;
  if (
    !conventionalCommitTypes.includes(
      type as (typeof conventionalCommitTypes)[number],
    )
  )
    diagnostics.push(
      diagnostic(
        "UNSUPPORTED_TYPE",
        "error",
        `Type must be one of: ${conventionalCommitTypes.join(", ")}.`,
        "type",
        1,
      ),
    );
  if (header.length > 100)
    diagnostics.push(
      diagnostic(
        "HEADER_TOO_LONG",
        "warning",
        "Header is longer than 100 UTF-16 code units.",
        "header",
        1,
      ),
    );
  if (description!.length > 72)
    diagnostics.push(
      diagnostic(
        "DESCRIPTION_TOO_LONG",
        "warning",
        "Description is longer than 72 UTF-16 code units.",
        "description",
        1,
        header.indexOf(description!) + 1,
      ),
    );
  if (description!.endsWith("."))
    diagnostics.push(
      diagnostic(
        "DESCRIPTION_TRAILING_PERIOD",
        "warning",
        "Description conventionally omits a trailing period.",
        "description",
        1,
        header.length,
      ),
    );
  if (lines.length > 1 && lines[1] !== "")
    diagnostics.push(
      diagnostic(
        "MISSING_BLANK_LINE",
        "error",
        "Body or footers must be separated from the header by a blank line.",
        "lines.1",
        2,
      ),
    );

  const parsedTail = parseFooters(
    lines,
    lines.length > 1 && lines[1] === "" ? 2 : 1,
    diagnostics,
  );
  const hasBreakingFooter = parsedTail.footers.some(
    (footer) => footer.token === "BREAKING CHANGE",
  );
  if (bang && !hasBreakingFooter)
    diagnostics.push(
      diagnostic(
        "BREAKING_DETAIL_MISSING",
        "warning",
        "A breaking header should include a BREAKING CHANGE footer with details.",
        "footers",
        1,
      ),
    );
  const parsed: ParsedConventionalCommit = {
    type: type!,
    scope: scope ?? null,
    breaking: Boolean(bang || hasBreakingFooter),
    description: description!,
    body: parsedTail.body,
    footers: parsedTail.footers,
  };
  return reportFor(parsed, diagnostics, inputBytes);
}
