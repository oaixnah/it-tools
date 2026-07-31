import type { ToolExecutionResult } from "@/lib/tools/types";
import { validateConventionalCommit } from "./conventional-commit";
import {
  conventionalCommitTypes,
  maximumGitWorkflowFooters,
  maximumGitWorkflowInputBytes,
  maximumGitWorkflowLineBytes,
  maximumGitWorkflowLines,
  maximumGitWorkflowOutputBytes,
  type CommitMessageFooterInput,
  type ConventionalCommitType,
  type GeneratedCommitMessage,
} from "./types";

const textEncoder = new TextEncoder();
const scopePattern = /^[a-z0-9][a-z0-9._/-]{0,31}$/u;
const footerTokenPattern = /^[A-Za-z][A-Za-z0-9-]*$/u;

function fail(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function normalizeBlock(value: string) {
  const lines = value.replace(/\r\n?/gu, "\n").split("\n");
  while (lines[0] === "") lines.shift();
  while (lines.at(-1) === "") lines.pop();
  return lines.join("\n");
}

function validateTextField(value: unknown, path: string) {
  if (typeof value !== "string")
    return fail("INVALID_INPUT", `${path} must be text.`, path);
  if (value.includes("\0"))
    return fail("INVALID_INPUT", `${path} cannot contain NUL bytes.`, path);
  const normalized = value.replace(/\r\n?/gu, "\n");
  const lines = normalized.split("\n");
  const oversizedLine = lines.findIndex(
    (line) => textEncoder.encode(line).byteLength > maximumGitWorkflowLineBytes,
  );
  if (oversizedLine >= 0)
    return fail(
      "LIMIT_EXCEEDED",
      `${path} line ${oversizedLine + 1} cannot exceed 512 bytes.`,
      path,
    );
  return { ok: true as const, value: normalized };
}

function validateFooters(value: unknown) {
  if (!Array.isArray(value))
    return fail("INVALID_INPUT", "footers must be an array.", "footers");
  if (value.length > maximumGitWorkflowFooters)
    return fail(
      "LIMIT_EXCEEDED",
      "Commit message cannot contain more than 100 footers.",
      "footers",
    );
  const tokens = new Set<string>();
  const footers: CommitMessageFooterInput[] = [];
  for (const [index, item] of value.entries()) {
    if (!isRecord(item))
      return fail(
        "INVALID_INPUT",
        "Each footer must contain a token and value.",
        `footers.${index}`,
      );
    const token = item.token;
    const footerValue = item.value;
    if (typeof token !== "string" || !footerTokenPattern.test(token))
      return fail(
        "INVALID_INPUT",
        "Footer tokens must start with a letter and contain only letters, numbers, or hyphens.",
        `footers.${index}.token`,
      );
    if (token.toUpperCase() === "BREAKING CHANGE")
      return fail(
        "INVALID_INPUT",
        "Use the dedicated breaking change field instead.",
        `footers.${index}.token`,
      );
    const normalizedToken = token.toLowerCase();
    if (tokens.has(normalizedToken))
      return fail(
        "INVALID_INPUT",
        "Footer tokens must be unique.",
        `footers.${index}.token`,
      );
    tokens.add(normalizedToken);
    const checkedValue = validateTextField(
      footerValue,
      `footers.${index}.value`,
    );
    if (!checkedValue.ok) return checkedValue;
    if (
      checkedValue.value === "" ||
      checkedValue.value.includes("\n") ||
      checkedValue.value !== checkedValue.value.trim()
    )
      return fail(
        "INVALID_INPUT",
        "Footer values must be one non-empty line without surrounding whitespace.",
        `footers.${index}.value`,
      );
    footers.push({ token, value: checkedValue.value });
  }
  return { ok: true as const, value: footers };
}

export function buildCommitMessage(
  request: unknown,
): ToolExecutionResult<GeneratedCommitMessage> {
  if (!isRecord(request) || request.schemaVersion !== 1)
    return fail(
      "INVALID_INPUT",
      "Commit message request must use schema version 1.",
      "request",
    );
  const type = request.type;
  if (
    typeof type !== "string" ||
    !conventionalCommitTypes.includes(type as ConventionalCommitType)
  )
    return fail(
      "INVALID_INPUT",
      `Type must be one of: ${conventionalCommitTypes.join(", ")}.`,
      "type",
    );
  if (typeof request.breaking !== "boolean")
    return fail("INVALID_INPUT", "breaking must be a boolean.", "breaking");

  const scopeResult = validateTextField(request.scope, "scope");
  if (!scopeResult.ok) return scopeResult;
  const descriptionResult = validateTextField(
    request.description,
    "description",
  );
  if (!descriptionResult.ok) return descriptionResult;
  const bodyResult = validateTextField(request.body, "body");
  if (!bodyResult.ok) return bodyResult;
  const breakingResult = validateTextField(
    request.breakingDescription,
    "breakingDescription",
  );
  if (!breakingResult.ok) return breakingResult;
  const footersResult = validateFooters(request.footers);
  if (!footersResult.ok) return footersResult;

  const scope = scopeResult.value;
  const description = descriptionResult.value;
  const body = normalizeBlock(bodyResult.value);
  const breakingDescription = breakingResult.value;
  const footers = footersResult.value;
  if (scope !== "" && !scopePattern.test(scope))
    return fail(
      "INVALID_INPUT",
      "Scope must be 1–32 lowercase letters, numbers, dots, underscores, slashes, or hyphens.",
      "scope",
    );
  if (
    description === "" ||
    description.includes("\n") ||
    description !== description.trim()
  )
    return fail(
      "EMPTY_INPUT",
      "Description must be one non-empty line without surrounding whitespace.",
      "description",
    );
  if (description.length > 72)
    return fail(
      "LIMIT_EXCEEDED",
      "Description cannot exceed 72 UTF-16 code units.",
      "description",
    );
  if (description.endsWith("."))
    return fail(
      "INVALID_INPUT",
      "Description cannot end with a period.",
      "description",
    );
  if (
    request.breaking &&
    (breakingDescription === "" ||
      breakingDescription.includes("\n") ||
      breakingDescription !== breakingDescription.trim())
  )
    return fail(
      "EMPTY_INPUT",
      "Breaking changes require a one-line description.",
      "breakingDescription",
    );

  const header = `${type}${scope ? `(${scope})` : ""}${request.breaking ? "!" : ""}: ${description}`;
  if (header.length > 100)
    return fail(
      "LIMIT_EXCEEDED",
      "Generated header cannot exceed 100 UTF-16 code units.",
      "header",
    );
  const footerLines = [
    ...(request.breaking ? [`BREAKING CHANGE: ${breakingDescription}`] : []),
    ...footers.map((footer) => `${footer.token}: ${footer.value}`),
  ];
  const sections = [header];
  if (body) sections.push(body);
  if (footerLines.length) sections.push(footerLines.join("\n"));
  const message = `${sections.join("\n\n")}\n`;

  const inputText = [
    scope,
    description,
    bodyResult.value,
    breakingDescription,
    ...footers.flatMap((footer) => [footer.token, footer.value]),
  ].join("\n");
  const inputBytes = textEncoder.encode(inputText).byteLength;
  const inputLines = inputText.split("\n").length;
  if (inputBytes > maximumGitWorkflowInputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Commit message fields cannot exceed 64 KiB.",
      "request",
    );
  if (inputLines > maximumGitWorkflowLines)
    return fail(
      "LIMIT_EXCEEDED",
      "Commit message fields cannot exceed 1,000 lines.",
      "request",
    );
  const outputBytes = textEncoder.encode(message).byteLength;
  if (outputBytes > maximumGitWorkflowOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Commit message cannot exceed 128 KiB.",
      "output",
    );

  const validated = validateConventionalCommit(message);
  if (!validated.ok)
    return {
      ok: false,
      error: {
        ...validated.error,
        message: `Generated message failed validation: ${validated.error.message}`,
        path: validated.error.path ?? "output",
      },
    };
  const expectedFooters = [
    ...(request.breaking
      ? [{ token: "BREAKING CHANGE", value: breakingDescription }]
      : []),
    ...footers,
  ];
  const parsed = validated.value.parsed;
  const parsedMatches =
    validated.value.valid &&
    validated.value.summary.warnings === 0 &&
    parsed?.type === type &&
    parsed.scope === (scope || null) &&
    parsed.breaking === request.breaking &&
    parsed.description === description &&
    parsed.body === (body || null) &&
    parsed.footers.length === expectedFooters.length &&
    parsed.footers.every(
      (footer, index) =>
        footer.token === expectedFooters[index]?.token &&
        footer.value === expectedFooters[index]?.value,
    );
  if (!parsedMatches)
    return fail(
      "INVALID_INPUT",
      "The body or footer layout is ambiguous to the shared parser.",
      "body",
    );

  return {
    ok: true,
    value: {
      schemaVersion: 1,
      message,
      validation: validated.value,
      artifact: {
        schemaVersion: 1,
        kind: "commit-message",
        content: message,
        fileName: "commit-message.txt",
        inputBytes,
        outputBytes,
      },
    },
  };
}
