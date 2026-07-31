import type { ToolExecutionResult } from "@/lib/tools/types";
import { validateConventionalCommit } from "./conventional-commit";
import {
  failGitWorkflow,
  gitWorkflowTextEncoder,
  isGitWorkflowRecord,
  measureGitWorkflowFields,
  validateGitWorkflowText,
} from "./shared";
import {
  conventionalCommitTypes,
  maximumGitWorkflowFooters,
  maximumGitWorkflowOutputBytes,
  type CommitMessageFooterInput,
  type ConventionalCommitType,
  type GeneratedCommitMessage,
} from "./types";

const scopePattern = /^[a-z0-9][a-z0-9._/-]{0,31}$/u;
const footerTokenPattern = /^[A-Za-z][A-Za-z0-9-]*$/u;

function normalizeBlock(value: string) {
  const lines = value.replace(/\r\n?/gu, "\n").split("\n");
  while (lines[0] === "") lines.shift();
  while (lines.at(-1) === "") lines.pop();
  return lines.join("\n");
}

function validateFooters(value: unknown) {
  if (!Array.isArray(value))
    return failGitWorkflow(
      "INVALID_INPUT",
      "footers must be an array.",
      "footers",
    );
  if (value.length > maximumGitWorkflowFooters)
    return failGitWorkflow(
      "LIMIT_EXCEEDED",
      "Commit message cannot contain more than 100 footers.",
      "footers",
    );
  const tokens = new Set<string>();
  const footers: CommitMessageFooterInput[] = [];
  for (const [index, item] of value.entries()) {
    if (!isGitWorkflowRecord(item))
      return failGitWorkflow(
        "INVALID_INPUT",
        "Each footer must contain a token and value.",
        `footers.${index}`,
      );
    const token = item.token;
    const footerValue = item.value;
    if (typeof token !== "string" || !footerTokenPattern.test(token))
      return failGitWorkflow(
        "INVALID_INPUT",
        "Footer tokens must start with a letter and contain only letters, numbers, or hyphens.",
        `footers.${index}.token`,
      );
    if (token.toUpperCase() === "BREAKING CHANGE")
      return failGitWorkflow(
        "INVALID_INPUT",
        "Use the dedicated breaking change field instead.",
        `footers.${index}.token`,
      );
    const normalizedToken = token.toLowerCase();
    if (tokens.has(normalizedToken))
      return failGitWorkflow(
        "INVALID_INPUT",
        "Footer tokens must be unique.",
        `footers.${index}.token`,
      );
    tokens.add(normalizedToken);
    const checkedValue = validateGitWorkflowText(
      footerValue,
      `footers.${index}.value`,
    );
    if (!checkedValue.ok) return checkedValue;
    if (
      checkedValue.value === "" ||
      checkedValue.value.includes("\n") ||
      checkedValue.value !== checkedValue.value.trim()
    )
      return failGitWorkflow(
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
  if (!isGitWorkflowRecord(request) || request.schemaVersion !== 1)
    return failGitWorkflow(
      "INVALID_INPUT",
      "Commit message request must use schema version 1.",
      "request",
    );
  const type = request.type;
  if (
    typeof type !== "string" ||
    !conventionalCommitTypes.includes(type as ConventionalCommitType)
  )
    return failGitWorkflow(
      "INVALID_INPUT",
      `Type must be one of: ${conventionalCommitTypes.join(", ")}.`,
      "type",
    );
  if (typeof request.breaking !== "boolean")
    return failGitWorkflow(
      "INVALID_INPUT",
      "breaking must be a boolean.",
      "breaking",
    );

  const scopeResult = validateGitWorkflowText(request.scope, "scope");
  if (!scopeResult.ok) return scopeResult;
  const descriptionResult = validateGitWorkflowText(
    request.description,
    "description",
  );
  if (!descriptionResult.ok) return descriptionResult;
  const bodyResult = validateGitWorkflowText(request.body, "body");
  if (!bodyResult.ok) return bodyResult;
  const breakingResult = validateGitWorkflowText(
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
    return failGitWorkflow(
      "INVALID_INPUT",
      "Scope must be 1–32 lowercase letters, numbers, dots, underscores, slashes, or hyphens.",
      "scope",
    );
  if (
    description === "" ||
    description.includes("\n") ||
    description !== description.trim()
  )
    return failGitWorkflow(
      "EMPTY_INPUT",
      "Description must be one non-empty line without surrounding whitespace.",
      "description",
    );
  if (description.length > 72)
    return failGitWorkflow(
      "LIMIT_EXCEEDED",
      "Description cannot exceed 72 UTF-16 code units.",
      "description",
    );
  if (description.endsWith("."))
    return failGitWorkflow(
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
    return failGitWorkflow(
      "EMPTY_INPUT",
      "Breaking changes require a one-line description.",
      "breakingDescription",
    );

  const header = `${type}${scope ? `(${scope})` : ""}${request.breaking ? "!" : ""}: ${description}`;
  if (header.length > 100)
    return failGitWorkflow(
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

  const measured = measureGitWorkflowFields(
    [
      scope,
      description,
      bodyResult.value,
      breakingDescription,
      ...footers.flatMap((footer) => [footer.token, footer.value]),
    ],
    "Commit message fields",
  );
  if (!measured.ok) return measured;
  const outputBytes = gitWorkflowTextEncoder.encode(message).byteLength;
  if (outputBytes > maximumGitWorkflowOutputBytes)
    return failGitWorkflow(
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
    return failGitWorkflow(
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
        inputBytes: measured.value,
        outputBytes,
      },
    },
  };
}
