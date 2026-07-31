import type { ToolExecutionResult } from "@/lib/tools/types";
import { validateConventionalCommit } from "./conventional-commit";
import {
  gitCommandWorkflows,
  maximumGitWorkflowInputBytes,
  maximumGitWorkflowLineBytes,
  maximumGitWorkflowLines,
  maximumGitWorkflowOutputBytes,
  maximumGitWorkflowPathspecs,
  type GeneratedGitCommands,
  type GitCommandWorkflow,
} from "./types";

const textEncoder = new TextEncoder();
const refPattern = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/u;
const remotePattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u;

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

function quotePosix(value: string) {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

function validateText(value: unknown, path: string) {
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

function validateRef(value: unknown, path: string, required = true) {
  const checked = validateText(value, path);
  if (!checked.ok) return checked;
  const ref = checked.value;
  if (!required && ref === "") return { ok: true as const, value: ref };
  const segments = ref.split("/");
  if (
    !refPattern.test(ref) ||
    ref === "@" ||
    ref.includes("..") ||
    ref.includes("@{") ||
    ref.includes("//") ||
    ref.endsWith(".") ||
    ref.endsWith("/") ||
    segments.some(
      (segment) =>
        segment === "" || segment.startsWith(".") || segment.endsWith(".lock"),
    )
  )
    return fail(
      required && ref === "" ? "EMPTY_INPUT" : "INVALID_INPUT",
      `${path} must be a safe Git ref name of at most 128 characters.`,
      path,
    );
  return { ok: true as const, value: ref };
}

function validateRemote(value: unknown) {
  const checked = validateText(value, "remote");
  if (!checked.ok) return checked;
  if (!remotePattern.test(checked.value))
    return fail(
      checked.value === "" ? "EMPTY_INPUT" : "INVALID_INPUT",
      "remote must be a local Git remote alias, not a URL.",
      "remote",
    );
  return checked;
}

function validatePathspecs(value: unknown) {
  if (!Array.isArray(value))
    return fail("INVALID_INPUT", "pathspecs must be an array.", "pathspecs");
  if (value.length === 0)
    return fail(
      "EMPTY_INPUT",
      "Stage and commit requires at least one pathspec.",
      "pathspecs",
    );
  if (value.length > maximumGitWorkflowPathspecs)
    return fail(
      "LIMIT_EXCEEDED",
      "Git commands cannot contain more than 100 pathspecs.",
      "pathspecs",
    );
  const pathspecs: string[] = [];
  for (const [index, item] of value.entries()) {
    const path = `pathspecs.${index}`;
    const checked = validateText(item, path);
    if (!checked.ok) return checked;
    const pathspec = checked.value;
    if (
      pathspec === "" ||
      pathspec.includes("\n") ||
      pathspec.startsWith("/") ||
      pathspec.split("/").some((segment) => segment === "..")
    )
      return fail(
        pathspec === "" ? "EMPTY_INPUT" : "INVALID_INPUT",
        "Pathspecs must be non-empty repository-relative paths without parent traversal.",
        path,
      );
    pathspecs.push(pathspec);
  }
  return { ok: true as const, value: pathspecs };
}

function measureFields(values: readonly string[]) {
  const input = values.join("\n");
  const inputBytes = textEncoder.encode(input).byteLength;
  if (inputBytes > maximumGitWorkflowInputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Git command fields cannot exceed 64 KiB.",
      "request",
    );
  if (input.split("\n").length > maximumGitWorkflowLines)
    return fail(
      "LIMIT_EXCEEDED",
      "Git command fields cannot exceed 1,000 lines.",
      "request",
    );
  return { ok: true as const, value: inputBytes };
}

export function buildGitCommands(
  request: unknown,
): ToolExecutionResult<GeneratedGitCommands> {
  if (!isRecord(request) || request.schemaVersion !== 1)
    return fail(
      "INVALID_INPUT",
      "Git command request must use schema version 1.",
      "request",
    );
  if (
    typeof request.workflow !== "string" ||
    !gitCommandWorkflows.includes(request.workflow as GitCommandWorkflow)
  )
    return fail("INVALID_INPUT", "Select a supported workflow.", "workflow");
  const workflow = request.workflow as GitCommandWorkflow;
  for (const field of [
    "branch",
    "startPoint",
    "remote",
    "baseBranch",
    "message",
  ] as const)
    if (typeof request[field] !== "string")
      return fail("INVALID_INPUT", `${field} must be text.`, field);
  if (!Array.isArray(request.pathspecs))
    return fail("INVALID_INPUT", "pathspecs must be an array.", "pathspecs");

  const commands: string[] = [];
  let inputValues: string[] = [];
  if (workflow === "create-branch") {
    const branch = validateRef(request.branch, "branch");
    if (!branch.ok) return branch;
    const startPoint = validateRef(request.startPoint, "startPoint", false);
    if (!startPoint.ok) return startPoint;
    inputValues = [branch.value, startPoint.value];
    commands.push(
      `git switch --create ${quotePosix(branch.value)}${startPoint.value ? ` ${quotePosix(startPoint.value)}` : ""}`,
    );
  }
  if (workflow === "stage-and-commit") {
    const message = validateText(request.message, "message");
    if (!message.ok) return message;
    const pathspecs = validatePathspecs(request.pathspecs);
    if (!pathspecs.ok) return pathspecs;
    inputValues = [message.value, ...pathspecs.value];
    const validation = validateConventionalCommit(message.value);
    if (!validation.ok)
      return {
        ok: false,
        error: {
          ...validation.error,
          message: `Commit message failed validation: ${validation.error.message}`,
          path: "message",
        },
      };
    if (!validation.value.valid)
      return fail(
        "INVALID_INPUT",
        validation.value.diagnostics[0]?.message ??
          "Commit message must be a valid Conventional Commit.",
        "message",
      );
    commands.push(
      `git add -- ${pathspecs.value
        .map((pathspec) => quotePosix(`:(literal)${pathspec}`))
        .join(" ")}`,
      `git commit --message ${quotePosix(message.value)}`,
    );
  }
  if (workflow === "update-from-remote") {
    const remote = validateRemote(request.remote);
    if (!remote.ok) return remote;
    const baseBranch = validateRef(request.baseBranch, "baseBranch");
    if (!baseBranch.ok) return baseBranch;
    inputValues = [remote.value, baseBranch.value];
    commands.push(
      `git fetch -- ${quotePosix(remote.value)} ${quotePosix(baseBranch.value)}`,
      `git rebase ${quotePosix(`${remote.value}/${baseBranch.value}`)}`,
    );
  }
  if (workflow === "publish-branch") {
    const remote = validateRemote(request.remote);
    if (!remote.ok) return remote;
    const branch = validateRef(request.branch, "branch");
    if (!branch.ok) return branch;
    inputValues = [remote.value, branch.value];
    commands.push(
      `git push --set-upstream -- ${quotePosix(remote.value)} ${quotePosix(branch.value)}`,
    );
  }

  const measured = measureFields(inputValues);
  if (!measured.ok) return measured;

  const content = `#!/bin/sh\nset -eu\n\n${commands.join("\n")}\n`;
  const outputBytes = textEncoder.encode(content).byteLength;
  if (outputBytes > maximumGitWorkflowOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Git command script cannot exceed 128 KiB.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      workflow,
      commands,
      artifact: {
        schemaVersion: 1,
        kind: "command-sequence",
        content,
        fileName: "git-commands.sh",
        inputBytes: measured.value,
        outputBytes,
      },
    },
  };
}
