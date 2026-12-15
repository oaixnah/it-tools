import {
  buildRedactedConfigReport,
  summarizeConfigDiagnostics,
} from "@/lib/tools/config-diagnostics/report";
import { maximumConfigInputBytes } from "@/lib/tools/config-diagnostics/file";
import type { ConfigDiagnostic } from "@/lib/tools/config-diagnostics/types";
import type { ToolExecutionResult } from "@/lib/tools/types";

import type {
  DockerfileInspection,
  DockerfileInstruction,
  RedactedDockerfileInspection,
} from "./types";

export const maximumDockerfileInputBytes = maximumConfigInputBytes;

const standardInstructions = new Set([
  "ADD",
  "ARG",
  "CMD",
  "COPY",
  "ENTRYPOINT",
  "ENV",
  "EXPOSE",
  "FROM",
  "HEALTHCHECK",
  "LABEL",
  "MAINTAINER",
  "ONBUILD",
  "RUN",
  "SHELL",
  "STOPSIGNAL",
  "USER",
  "VOLUME",
  "WORKDIR",
]);

const runtimeInstructions = new Set(["CMD", "ENTRYPOINT", "HEALTHCHECK"]);
const sensitiveNamePattern =
  /(?:^|[_.-])(?:SECRET|TOKEN|PASSWORD|PASSWD|PWD|PRIVATE_KEY|API_KEY|ACCESS_KEY|CLIENT_SECRET|AUTHORIZATION|CREDENTIALS?|COOKIE|SESSION|DATABASE_URL|DB_URL)(?:$|[_.-])/iu;

interface ParsedPhysicalInstruction {
  source: string;
  line: number;
  endLine: number;
  danglingContinuation: boolean;
  unterminatedHeredoc: boolean;
}

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
): ToolExecutionResult<DockerfileInspection> {
  return { ok: false, error: { code, message, path: "source" } };
}

function diagnostic(
  code: string,
  severity: ConfigDiagnostic["severity"],
  message: string,
  line: number,
  column: number,
  path: string,
): ConfigDiagnostic {
  return {
    code,
    severity,
    message,
    location: { line, column },
    path,
  };
}

function hasContinuation(line: string, escape: string) {
  const trimmed = line.trimEnd();
  let count = 0;
  for (
    let index = trimmed.length - 1;
    index >= 0 && trimmed[index] === escape;
    index -= 1
  ) {
    count += 1;
  }
  return count % 2 === 1;
}

function stripContinuation(line: string) {
  return line.trimEnd().slice(0, -1);
}

function heredocDelimiters(source: string) {
  const delimiters: { value: string; stripTabs: boolean }[] = [];
  let quote: "'" | '"' | null = null;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]!;
    if (quote) {
      if (quote === '"' && character === "\\") {
        index += 1;
        continue;
      }
      if (character === quote) quote = null;
      continue;
    }
    if (character === "'" || character === '"') {
      quote = character;
      continue;
    }
    if (character !== "<" || source[index + 1] !== "<") continue;
    if (source[index + 2] === "<") {
      index += 2;
      continue;
    }

    let cursor = index + 2;
    let stripTabs = false;
    if (source[cursor] === "-") {
      stripTabs = true;
      cursor += 1;
    }
    while (cursor < source.length && /\s/u.test(source[cursor]!)) cursor += 1;

    let value = "";
    const delimiterQuote = source[cursor];
    if (delimiterQuote === "'" || delimiterQuote === '"') {
      cursor += 1;
      while (cursor < source.length && source[cursor] !== delimiterQuote) {
        value += source[cursor];
        cursor += 1;
      }
      if (source[cursor] !== delimiterQuote) value = "";
      else cursor += 1;
    } else {
      while (cursor < source.length && /\w/u.test(source[cursor]!)) {
        value += source[cursor];
        cursor += 1;
      }
    }
    if (value) {
      delimiters.push({ value, stripTabs });
      index = cursor - 1;
    }
  }
  return delimiters;
}

function parserEscape(lines: readonly string[]) {
  let escape = "\\";
  const seen = new Set<string>();
  for (const line of lines) {
    const match = /^#\s*(syntax|escape|check)\s*=\s*(.*?)\s*$/iu.exec(line);
    if (!match) break;
    const name = match[1]!.toLowerCase();
    if (seen.has(name)) break;
    seen.add(name);
    if (name === "escape" && (match[2] === "\\" || match[2] === "`")) {
      escape = match[2];
    }
  }
  return escape;
}

function parsePhysicalInstructions(
  lines: readonly string[],
  escape: string,
): ParsedPhysicalInstruction[] {
  const parsed: ParsedPhysicalInstruction[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const sourceLine = lines[index]!;
    const trimmed = sourceLine.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;

    const start = index;
    const segments: string[] = [];
    let current = sourceLine;
    let danglingContinuation = false;
    while (hasContinuation(current, escape)) {
      segments.push(stripContinuation(current));
      let next = index + 1;
      while (next < lines.length && lines[next]!.trimStart().startsWith("#")) {
        next += 1;
      }
      if (next >= lines.length) {
        danglingContinuation = true;
        break;
      }
      index = next;
      current = lines[index]!;
    }
    if (!danglingContinuation) segments.push(current);

    const instructionSource = segments.join("\n");
    const delimiters = heredocDelimiters(instructionSource);
    const heredocLines: string[] = [];
    let unterminatedHeredoc = false;
    for (const delimiter of delimiters) {
      let found = false;
      while (index + 1 < lines.length) {
        index += 1;
        const heredocLine = lines[index]!;
        heredocLines.push(heredocLine);
        const candidate = delimiter.stripTabs
          ? heredocLine.replace(/^\t+/u, "")
          : heredocLine;
        if (candidate === delimiter.value) {
          found = true;
          break;
        }
      }
      if (!found) {
        unterminatedHeredoc = true;
        break;
      }
    }

    parsed.push({
      source: [...segments, ...heredocLines].join("\n"),
      line: start + 1,
      endLine: index + 1,
      danglingContinuation,
      unterminatedHeredoc,
    });
  }
  return parsed;
}

function sensitiveInstruction(keyword: string, argument: string) {
  if (keyword !== "ARG" && keyword !== "ENV") return false;
  const names =
    keyword === "ARG"
      ? [argument.trim().split(/[=\s]/u, 1)[0] ?? ""]
      : Array.from(
          argument.matchAll(/(?:^|\s)([A-Za-z_][A-Za-z0-9_.-]*)\s*(?:=|\s)/gu),
        )
          .map((match) => match[1] ?? "")
          .filter(Boolean);
  return names.some((name) => sensitiveNamePattern.test(name));
}

function parseFrom(argument: string) {
  const match =
    /^(?:(?:--[A-Za-z][A-Za-z0-9-]*=(?:"[^"]*"|'[^']*'|\S+))\s+)*(\S+)(?:\s+[Aa][Ss]\s+([A-Za-z0-9_.-]+))?\s*$/u.exec(
      argument,
    );
  return match ? { image: match[1]!, alias: match[2] } : null;
}

function baseImageDiagnostic(
  image: string,
  line: number,
  path: string,
): ConfigDiagnostic | null {
  if (image.startsWith("$")) {
    return diagnostic(
      "DOCKERFILE_DYNAMIC_BASE_IMAGE",
      "info",
      "The base image is dynamic and cannot be verified statically.",
      line,
      1,
      path,
    );
  }
  if (image.toLowerCase() === "scratch" || image.includes("@")) return null;
  const leaf = image.slice(image.lastIndexOf("/") + 1);
  if (!leaf.includes(":")) {
    return diagnostic(
      "DOCKERFILE_UNTAGGED_BASE_IMAGE",
      "warning",
      "The base image has no explicit tag or digest.",
      line,
      1,
      path,
    );
  }
  if (leaf.slice(leaf.lastIndexOf(":") + 1).toLowerCase() === "latest") {
    return diagnostic(
      "DOCKERFILE_LATEST_BASE_IMAGE",
      "warning",
      "The base image uses the mutable latest tag.",
      line,
      1,
      path,
    );
  }
  return diagnostic(
    "DOCKERFILE_UNPINNED_BASE_IMAGE",
    "info",
    "The tagged base image is not pinned by digest.",
    line,
    1,
    path,
  );
}

function runtimeForm(keyword: string, argument: string) {
  if (keyword !== "CMD" && keyword !== "ENTRYPOINT") return undefined;
  return argument.trimStart().startsWith("[") ? "exec" : "shell";
}

function buildInspection(
  instructions: DockerfileInstruction[],
  stageCount: number,
  diagnostics: ConfigDiagnostic[],
): DockerfileInspection {
  const summary = summarizeConfigDiagnostics(diagnostics);
  const report = buildRedactedConfigReport({
    title: "Dockerfile Analysis",
    itemLabel: "Instructions",
    items: instructions.map((instruction) => ({
      label: instruction.keyword,
      line: instruction.line,
      annotations: [
        ...(instruction.stage === null
          ? ["global"]
          : [`stage ${instruction.stage + 1}`]),
        ...(instruction.multiline
          ? [`lines ${instruction.line}-${instruction.endLine}`]
          : []),
        ...(instruction.sensitive ? ["possibly sensitive"] : []),
        ...(instruction.runtimeForm ? [`${instruction.runtimeForm} form`] : []),
      ],
    })),
    diagnostics,
    summary,
  });
  return { instructions, stageCount, diagnostics, summary, report };
}

export function redactDockerfileInspection(
  inspection: DockerfileInspection,
): RedactedDockerfileInspection {
  return {
    instructions: inspection.instructions.map(
      ({ argument: _argument, ...instruction }) => instruction,
    ),
    stageCount: inspection.stageCount,
    diagnostics: inspection.diagnostics.map((item) => ({
      ...item,
      ...(item.location ? { location: { ...item.location } } : {}),
    })),
    summary: { ...inspection.summary },
    report: inspection.report,
  };
}

export function inspectDockerfile(
  input: unknown,
): ToolExecutionResult<DockerfileInspection> {
  if (typeof input !== "string") {
    return failure("INVALID_INPUT", "Dockerfile input must be text.");
  }
  if (input.trim() === "") {
    return failure("EMPTY_INPUT", "Enter Dockerfile content to analyze.");
  }
  if (
    new TextEncoder().encode(input).byteLength > maximumDockerfileInputBytes
  ) {
    return failure(
      "LIMIT_EXCEEDED",
      `Dockerfile input cannot exceed ${maximumDockerfileInputBytes} bytes.`,
    );
  }
  if (input.includes("\0")) {
    return failure(
      "INVALID_INPUT",
      "Dockerfile input cannot contain NUL bytes.",
    );
  }

  const lines = input.replace(/\r\n?/gu, "\n").split("\n");
  const physical = parsePhysicalInstructions(lines, parserEscape(lines));
  const instructions: DockerfileInstruction[] = [];
  const diagnostics: ConfigDiagnostic[] = [];
  const aliases = new Set<string>();
  const runtimeSeen = new Set<string>();
  const stageUsers = new Map<
    number,
    { value: string; line: number; path: string }
  >();
  const stageFromLines: number[] = [];
  let stage = -1;

  for (const parsed of physical) {
    const match = /^\s*([A-Za-z][A-Za-z0-9_-]*)(?:[ \t]+([\s\S]*))?$/u.exec(
      parsed.source,
    );
    if (!match) {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_UNKNOWN_INSTRUCTION",
          "warning",
          "The analyzer could not recognize this instruction.",
          parsed.line,
          1,
          `instructions.${instructions.length}`,
        ),
      );
      continue;
    }

    const keyword = match[1]!.toUpperCase();
    const argument = match[2] ?? "";
    const path = `instructions.${instructions.length}`;
    if (keyword === "FROM") {
      stage += 1;
      stageFromLines.push(parsed.line);
    }
    const instructionStage = stage < 0 ? null : stage;
    const sensitive = sensitiveInstruction(keyword, argument);
    const form = runtimeForm(keyword, argument);
    instructions.push({
      keyword,
      argument,
      line: parsed.line,
      endLine: parsed.endLine,
      stage: instructionStage,
      sensitive,
      multiline: parsed.endLine > parsed.line,
      ...(form ? { runtimeForm: form } : {}),
    });

    if (parsed.danglingContinuation) {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_DANGLING_CONTINUATION",
          "error",
          "The final instruction has a continuation without another line.",
          parsed.endLine,
          1,
          path,
        ),
      );
    }
    if (parsed.unterminatedHeredoc) {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_UNTERMINATED_HEREDOC",
          "error",
          "A here-document is missing its closing delimiter.",
          parsed.line,
          1,
          path,
        ),
      );
    }
    if (!standardInstructions.has(keyword)) {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_UNKNOWN_INSTRUCTION",
          "warning",
          "The instruction is not recognized by the standard analyzer.",
          parsed.line,
          1,
          path,
        ),
      );
    }
    if (argument.trim() === "") {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_EMPTY_ARGUMENT",
          "error",
          "Dockerfile instructions require an argument.",
          parsed.line,
          keyword.length + 1,
          path,
        ),
      );
    }
    if (instructionStage === null && keyword !== "ARG") {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_INSTRUCTION_BEFORE_FROM",
          "error",
          "Only ARG may appear before the first FROM instruction.",
          parsed.line,
          1,
          path,
        ),
      );
    }

    if (keyword === "FROM") {
      const from = parseFrom(argument);
      if (!from) {
        diagnostics.push(
          diagnostic(
            "DOCKERFILE_INVALID_FROM",
            "error",
            "FROM must contain one image and an optional stage alias.",
            parsed.line,
            1,
            path,
          ),
        );
      } else {
        const baseDiagnostic = baseImageDiagnostic(
          from.image,
          parsed.line,
          path,
        );
        if (baseDiagnostic) diagnostics.push(baseDiagnostic);
        if (from.alias) {
          const alias = from.alias.toLowerCase();
          if (aliases.has(alias)) {
            diagnostics.push(
              diagnostic(
                "DOCKERFILE_DUPLICATE_STAGE_ALIAS",
                "warning",
                "A build stage alias is declared more than once.",
                parsed.line,
                1,
                path,
              ),
            );
          }
          aliases.add(alias);
        }
      }
    }

    if (instructionStage !== null && runtimeInstructions.has(keyword)) {
      const runtimeKey = `${instructionStage}:${keyword}`;
      if (runtimeSeen.has(runtimeKey)) {
        diagnostics.push(
          diagnostic(
            "DOCKERFILE_DUPLICATE_RUNTIME_INSTRUCTION",
            "warning",
            "Only the final instruction of this type takes effect in the stage.",
            parsed.line,
            1,
            path,
          ),
        );
      }
      runtimeSeen.add(runtimeKey);
    }
    if (sensitive) {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_SECRET_IN_ARG_OR_ENV",
          "warning",
          "ARG or ENV may contain a secret and is always redacted from reports.",
          parsed.line,
          1,
          path,
        ),
      );
    }
    if (keyword === "USER" && instructionStage !== null) {
      const user = argument.trim().split(/\s/u, 1)[0] ?? "";
      stageUsers.set(instructionStage, {
        value: user.replace(/^(["'])(.*)\1$/u, "$2"),
        line: parsed.line,
        path,
      });
    }
    if (keyword === "ADD") {
      diagnostics.push(
        diagnostic(
          /(?:https?|git|ssh):\/\//iu.test(argument)
            ? "DOCKERFILE_REMOTE_ADD"
            : "DOCKERFILE_ADD_PREFER_COPY",
          /(?:https?|git|ssh):\/\//iu.test(argument) ? "warning" : "info",
          /(?:https?|git|ssh):\/\//iu.test(argument)
            ? "Remote ADD sources should be reviewed and integrity-checked."
            : "COPY is clearer when archive extraction or remote fetching is not needed.",
          parsed.line,
          1,
          path,
        ),
      );
    }
    if (
      keyword === "RUN" &&
      /\bapt-get\s+update\b/iu.test(argument) &&
      !/\bapt-get\s+install\b/iu.test(argument)
    ) {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_APT_UPDATE_SEPARATE",
          "warning",
          "Combine apt-get update and apt-get install in the same RUN instruction.",
          parsed.line,
          1,
          path,
        ),
      );
    }
    if (
      keyword === "WORKDIR" &&
      argument.trim() !== "" &&
      !/^(?:\/|\$|\$\{|[A-Za-z]:[\\/])/u.test(argument.trim())
    ) {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_RELATIVE_WORKDIR",
          "info",
          "Use an absolute WORKDIR for predictable path resolution.",
          parsed.line,
          1,
          path,
        ),
      );
    }
    if ((keyword === "CMD" || keyword === "ENTRYPOINT") && form === "shell") {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_SHELL_FORM_RUNTIME",
          "info",
          "Exec form provides more predictable signal and argument handling.",
          parsed.line,
          1,
          path,
        ),
      );
    }
  }

  if (stage < 0) {
    diagnostics.push(
      diagnostic(
        "DOCKERFILE_NO_FROM",
        "error",
        "A Dockerfile requires at least one FROM instruction.",
        1,
        1,
        "source",
      ),
    );
  } else {
    const finalUser = stageUsers.get(stage);
    if (!finalUser) {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_MISSING_FINAL_USER",
          "info",
          "The final stage does not explicitly select a non-root user.",
          stageFromLines[stage] ?? 1,
          1,
          `stages.${stage}`,
        ),
      );
    } else if (/^(?:root|0)(?::|$)/iu.test(finalUser.value)) {
      diagnostics.push(
        diagnostic(
          "DOCKERFILE_ROOT_USER",
          "warning",
          "The final stage explicitly selects the root user.",
          finalUser.line,
          1,
          finalUser.path,
        ),
      );
    }
  }

  return {
    ok: true,
    value: buildInspection(instructions, Math.max(stage + 1, 0), diagnostics),
  };
}
