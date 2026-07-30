import type { ToolError, ToolExecutionResult } from "../types";
import {
  promptVariableMaxEntries,
  promptVariableMaxNameLength,
  promptVariableMaxOccurrences,
  promptVariableMaxRenderedUtf8Bytes,
  promptVariableMaxUtf8Bytes,
  type PromptVariableTemplateRequest,
  type PromptVariableTemplateResult,
} from "./prompt-variable-template-types";

const identifierPattern = /^[A-Za-z_][A-Za-z0-9_]*$/u;
const encoder = new TextEncoder();

interface LiteralToken {
  kind: "literal";
  value: string;
}

interface VariableToken {
  kind: "variable";
  name: string;
}

type TemplateToken = LiteralToken | VariableToken;

function error(
  code: ToolError["code"],
  message: string,
  path?: string,
): ToolExecutionResult<PromptVariableTemplateResult> {
  return { ok: false, error: { code, message, path } };
}

function utf8Bytes(value: string) {
  return encoder.encode(value).length;
}

function parseTemplate(
  template: string,
):
  | { ok: true; tokens: TemplateToken[]; occurrences: number }
  | { ok: false; index: number; message: string } {
  const tokens: TemplateToken[] = [];
  let literal = "";
  let occurrences = 0;

  function flushLiteral() {
    if (!literal) return;
    tokens.push({ kind: "literal", value: literal });
    literal = "";
  }

  for (let index = 0; index < template.length;) {
    if (template.startsWith("\\{{", index)) {
      literal += "{{";
      index += 3;
      continue;
    }
    if (!template.startsWith("{{", index)) {
      literal += template[index]!;
      index += 1;
      continue;
    }

    flushLiteral();
    const closing = template.indexOf("}}", index + 2);
    if (closing < 0) {
      return {
        ok: false,
        index,
        message:
          "A variable opening delimiter is missing its closing delimiter.",
      };
    }
    const name = template.slice(index + 2, closing);
    if (
      !identifierPattern.test(name) ||
      name.length > promptVariableMaxNameLength
    ) {
      return {
        ok: false,
        index,
        message:
          "Variable names must use 1–64 ASCII letters, digits, or underscores and cannot start with a digit.",
      };
    }
    occurrences += 1;
    if (occurrences > promptVariableMaxOccurrences) {
      return {
        ok: false,
        index,
        message: "The template contains more than 4,096 variable references.",
      };
    }
    tokens.push({ kind: "variable", name });
    index = closing + 2;
  }
  flushLiteral();
  return { ok: true, tokens, occurrences };
}

export function executePromptVariableTemplate(
  request: PromptVariableTemplateRequest,
): ToolExecutionResult<PromptVariableTemplateResult> {
  if (!request.template.length) {
    return error("EMPTY_INPUT", "Enter a prompt template.", "template");
  }
  if (request.template.includes("\0")) {
    return error(
      "INVALID_INPUT",
      "The prompt template must not contain null bytes.",
      "template",
    );
  }
  const templateUtf8Bytes = utf8Bytes(request.template);
  if (templateUtf8Bytes > promptVariableMaxUtf8Bytes) {
    return error(
      "LIMIT_EXCEEDED",
      "The prompt template must not exceed 1 MiB of UTF-8 data.",
      "template",
    );
  }
  if (request.variables.length > promptVariableMaxEntries) {
    return error(
      "LIMIT_EXCEEDED",
      "Define no more than 256 variables.",
      "variables",
    );
  }

  const variableDataUtf8Bytes = utf8Bytes(JSON.stringify(request.variables));
  if (variableDataUtf8Bytes > promptVariableMaxUtf8Bytes) {
    return error(
      "LIMIT_EXCEEDED",
      "Variable data must not exceed 1 MiB of UTF-8 data.",
      "variables",
    );
  }

  const values = new Map<string, string>();
  for (const [index, entry] of request.variables.entries()) {
    const path = `variables.${index}`;
    if (
      !identifierPattern.test(entry.name) ||
      entry.name.length > promptVariableMaxNameLength
    ) {
      return error(
        "INVALID_INPUT",
        "Variable names must use 1–64 ASCII letters, digits, or underscores and cannot start with a digit.",
        `${path}.name`,
      );
    }
    if (values.has(entry.name)) {
      return error(
        "INVALID_INPUT",
        `The variable "${entry.name}" is defined more than once.`,
        `${path}.name`,
      );
    }
    if (entry.value.includes("\0")) {
      return error(
        "INVALID_INPUT",
        "Variable values must not contain null bytes.",
        `${path}.value`,
      );
    }
    values.set(entry.name, entry.value);
  }

  const parsed = parseTemplate(request.template);
  if (!parsed.ok) {
    return error(
      parsed.message.includes("4,096") ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      parsed.message,
      `template.${parsed.index}`,
    );
  }

  const occurrenceCounts = new Map<string, number>();
  const firstSeenNames: string[] = [];
  for (const token of parsed.tokens) {
    if (token.kind !== "variable") continue;
    if (!occurrenceCounts.has(token.name)) firstSeenNames.push(token.name);
    occurrenceCounts.set(
      token.name,
      (occurrenceCounts.get(token.name) ?? 0) + 1,
    );
  }
  const missing = firstSeenNames.find((name) => !values.has(name));
  if (missing) {
    return error(
      "INVALID_INPUT",
      `The template variable "${missing}" has no value.`,
      "variables",
    );
  }

  let rendered = "";
  let renderedUtf8Bytes = 0;
  for (const token of parsed.tokens) {
    const value =
      token.kind === "literal" ? token.value : (values.get(token.name) ?? "");
    renderedUtf8Bytes += utf8Bytes(value);
    if (renderedUtf8Bytes > promptVariableMaxRenderedUtf8Bytes) {
      return error(
        "LIMIT_EXCEEDED",
        "The rendered prompt must not exceed 1 MiB of UTF-8 data.",
        "rendered",
      );
    }
    rendered += value;
  }

  const usage = firstSeenNames.map((name) => ({
    name,
    occurrences: occurrenceCounts.get(name) ?? 0,
    empty: values.get(name) === "",
  }));
  const unusedNames = [...values.keys()].filter(
    (name) => !occurrenceCounts.has(name),
  );
  const diagnostics = unusedNames.map((name) => ({
    code: "UNUSED_VARIABLE",
    message: `The variable "${name}" is defined but not used by the template.`,
    path: `variables.${request.variables.findIndex((entry) => entry.name === name)}`,
  }));
  const summary = {
    definitions: values.size,
    variablesUsed: usage.length,
    occurrences: parsed.occurrences,
    unusedVariables: unusedNames.length,
    emptyValues: [...values.values()].filter((value) => value === "").length,
    templateUtf8Bytes,
    variableDataUtf8Bytes,
    renderedUtf8Bytes,
  };
  const reportJson = JSON.stringify(
    {
      version: 1,
      contentIncluded: false,
      summary,
      syntax: {
        placeholder: "{{name}}",
        escapedOpeningDelimiter: "\\{{",
        identifier: "[A-Za-z_][A-Za-z0-9_]{0,63}",
        caseSensitive: true,
        insertion: "verbatim",
      },
    },
    null,
    2,
  );
  return {
    ok: true,
    value: {
      version: 1,
      rendered,
      usage,
      unusedNames,
      diagnostics,
      summary,
      reportJson,
    },
  };
}
