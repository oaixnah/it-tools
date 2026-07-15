import * as prettierPluginBabel from "prettier/plugins/babel";
import * as prettierPluginEstree from "prettier/plugins/estree";
import * as prettierPluginHtml from "prettier/plugins/html";
import * as prettierPluginMarkdown from "prettier/plugins/markdown";
import * as prettierPluginPostcss from "prettier/plugins/postcss";
import { format as formatPrettier } from "prettier/standalone";
import { format as formatSql } from "sql-formatter";
import { validateTextInput } from "@/lib/tools/text/transform";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type { CodeFormatRequest, CodeFormatResponse } from "./types";

const parsers = {
  html: "html",
  css: "css",
  javascript: "babel",
  markdown: "markdown",
} as const;

function errorLocation(error: unknown) {
  if (error && typeof error === "object" && "loc" in error) {
    const loc = (
      error as { loc?: { start?: { line?: number; column?: number } } }
    ).loc?.start;
    if (loc?.line && loc.column !== undefined) {
      return { line: loc.line, column: loc.column + 1 };
    }
  }
  const message = error instanceof Error ? error.message : String(error);
  const match = /line\s+(\d+)(?:[, :] +|\s+column\s+)(\d+)/i.exec(message);
  return match
    ? { line: Number(match[1]), column: Number(match[2]) }
    : undefined;
}

function formatError(error: unknown): ToolExecutionResult<CodeFormatResponse> {
  const toolError: ToolError = {
    code: "INVALID_INPUT",
    message: error instanceof Error ? error.message : "The source is invalid.",
    location: errorLocation(error),
  };
  return { ok: false, error: toolError };
}

export async function executeCodeFormat(
  request: CodeFormatRequest,
): Promise<ToolExecutionResult<CodeFormatResponse>> {
  const valid = validateTextInput(request.source);
  if (!valid.ok) return valid;
  if (!request.source.trim()) {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", message: "Source code is required." },
    };
  }
  const useTabs = request.options.indent === "tab";
  const tabWidth = request.options.indent === "4" ? 4 : 2;
  try {
    const formatted =
      request.language === "sql"
        ? formatSql(request.source, {
            language: request.options.sqlDialect,
            tabWidth,
            useTabs,
            keywordCase: request.options.sqlKeywordCase,
          })
        : await formatPrettier(request.source, {
            parser: parsers[request.language],
            plugins: [
              prettierPluginBabel,
              prettierPluginEstree,
              prettierPluginHtml,
              prettierPluginMarkdown,
              prettierPluginPostcss,
            ],
            tabWidth,
            useTabs,
            printWidth: request.options.printWidth,
            singleQuote: request.options.singleQuote,
            semi: request.options.semi,
          });
    return { ok: true, value: { language: request.language, formatted } };
  } catch (error) {
    return formatError(error);
  }
}
