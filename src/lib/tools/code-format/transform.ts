import { generate } from "@babel/generator";
import { parse } from "@babel/parser";
import { minify as minifyCss } from "csso/dist/csso.esm";
import { minify as minifyHtml } from "html-minifier-terser/dist/htmlminifier.esm.bundle";
import * as prettierPluginBabel from "prettier/plugins/babel";
import * as prettierPluginEstree from "prettier/plugins/estree";
import * as prettierPluginHtml from "prettier/plugins/html";
import * as prettierPluginMarkdown from "prettier/plugins/markdown";
import * as prettierPluginPostcss from "prettier/plugins/postcss";
import { format as formatPrettier } from "prettier/standalone";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { format as formatSql } from "sql-formatter";
import { unified } from "unified";
import { validateTextInput } from "@/lib/tools/text/transform";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type { CodeFormatRequest, CodeFormatResponse } from "./types";

const parsers = {
  html: "html",
  css: "css",
  javascript: "babel",
  markdown: "markdown",
} as const;

const markdownProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkStringify, {
    bullet: "-",
    fences: true,
    listItemIndent: "one",
    resourceLink: true,
  });

function compactSql(
  source: string,
  dialect: CodeFormatRequest["options"]["sqlDialect"],
) {
  let output = "";
  let index = 0;
  let pendingWhitespace = false;

  const appendWhitespace = () => {
    if (pendingWhitespace && output && !output.endsWith("\n")) output += " ";
    pendingWhitespace = false;
  };

  while (index < source.length) {
    const character = source[index] ?? "";
    const next = source[index + 1] ?? "";

    if (/\s/u.test(character)) {
      pendingWhitespace = true;
      index += 1;
      continue;
    }

    if (
      (character === "-" && next === "-") ||
      (dialect === "mysql" && character === "#")
    ) {
      appendWhitespace();
      const end = source.indexOf("\n", index);
      if (end === -1) {
        output += source.slice(index);
        break;
      }
      output += `${source.slice(index, end).trimEnd()}\n`;
      pendingWhitespace = false;
      index = end + 1;
      continue;
    }

    if (character === "/" && next === "*") {
      appendWhitespace();
      const end = source.indexOf("*/", index + 2);
      if (end === -1) throw new Error("Unterminated SQL block comment.");
      output += source.slice(index, end + 2);
      index = end + 2;
      continue;
    }

    if (
      (character === "q" || character === "Q") &&
      next === "'" &&
      source[index + 2]
    ) {
      appendWhitespace();
      const opening = source[index + 2] ?? "";
      const closing =
        ({ "[": "]", "{": "}", "(": ")", "<": ">" } as Record<string, string>)[
          opening
        ] ?? opening;
      const terminator = `${closing}'`;
      const end = source.indexOf(terminator, index + 3);
      if (end === -1) throw new Error("Unterminated SQL alternative quote.");
      output += source.slice(index, end + terminator.length);
      index = end + terminator.length;
      continue;
    }

    const dollar =
      character === "$"
        ? /^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/u.exec(source.slice(index))?.[0]
        : undefined;
    if (dollar) {
      appendWhitespace();
      const end = source.indexOf(dollar, index + dollar.length);
      if (end === -1) throw new Error("Unterminated SQL dollar-quoted string.");
      output += source.slice(index, end + dollar.length);
      index = end + dollar.length;
      continue;
    }

    if (["'", '"', "`"].includes(character)) {
      appendWhitespace();
      const quote = character;
      const start = index;
      index += 1;
      while (index < source.length) {
        if (source[index] === quote) {
          if (source[index + 1] === quote) {
            index += 2;
            continue;
          }
          index += 1;
          break;
        }
        if (source[index] === "\\" && quote !== '"') index += 2;
        else index += 1;
      }
      if (source[index - 1] !== quote)
        throw new Error("Unterminated SQL quoted value.");
      output += source.slice(start, index);
      continue;
    }

    if (character === "[") {
      appendWhitespace();
      const start = index;
      index += 1;
      while (index < source.length) {
        if (source[index] === "]") {
          if (source[index + 1] === "]") {
            index += 2;
            continue;
          }
          index += 1;
          break;
        }
        index += 1;
      }
      if (source[index - 1] !== "]")
        throw new Error("Unterminated SQL bracket identifier.");
      output += source.slice(start, index);
      continue;
    }

    appendWhitespace();
    output += character;
    index += 1;
  }

  return output.trim();
}

function comparableMarkdownTree(value: unknown) {
  return JSON.stringify(value, (key, item) =>
    key === "position" ? undefined : item,
  );
}

async function minifySource(request: CodeFormatRequest) {
  const source = request.source;
  if (request.language === "html") {
    await formatPrettier(source, {
      parser: "html",
      plugins: [prettierPluginHtml],
    });
    return minifyHtml(source, {
      collapseWhitespace: true,
      conservativeCollapse: true,
      removeComments: true,
      removeOptionalTags: false,
      removeAttributeQuotes: false,
      collapseBooleanAttributes: false,
      minifyCSS: false,
      minifyJS: false,
      processConditionalComments: false,
    });
  }
  if (request.language === "css") {
    await formatPrettier(source, {
      parser: "css",
      plugins: [prettierPluginPostcss],
    });
    return minifyCss(source, { restructure: false }).css;
  }
  if (request.language === "javascript") {
    const ast = parse(source, {
      sourceType: "unambiguous",
      plugins: ["jsx"],
      allowReturnOutsideFunction: true,
    });
    return generate(ast, {
      compact: true,
      minified: true,
      comments: true,
      shouldPrintComment: (comment) => /@license|@preserve|^!/iu.test(comment),
    }).code;
  }
  if (request.language === "sql") {
    formatSql(source, { language: request.options.sqlDialect });
    return compactSql(source, request.options.sqlDialect);
  }

  const tree = markdownProcessor.parse(source);
  const candidate = markdownProcessor.stringify(tree);
  const reparsed = markdownProcessor.parse(candidate);
  if (comparableMarkdownTree(tree) !== comparableMarkdownTree(reparsed)) {
    throw new Error(
      "Markdown could not be compacted without changing its syntax tree.",
    );
  }
  return candidate.trimEnd();
}

function errorLocation(error: unknown) {
  if (error && typeof error === "object" && "loc" in error) {
    const raw = (
      error as {
        loc?: {
          line?: number;
          column?: number;
          start?: { line?: number; column?: number };
        };
      }
    ).loc;
    const loc = raw?.start ?? raw;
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
    const candidate =
      request.operation === "minify"
        ? await minifySource(request)
        : request.language === "sql"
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
    const encoder = new TextEncoder();
    const inputBytes = encoder.encode(request.source).byteLength;
    const candidateBytes = encoder.encode(candidate).byteLength;
    const noReduction =
      request.operation === "minify" && candidateBytes >= inputBytes;
    const output = noReduction ? request.source : candidate;
    const outputBytes = noReduction ? inputBytes : candidateBytes;
    const savedBytes = inputBytes - outputBytes;
    return {
      ok: true,
      value: {
        operation: request.operation,
        language: request.language,
        output,
        inputBytes,
        outputBytes,
        savedBytes,
        reductionRatio: inputBytes === 0 ? 0 : savedBytes / inputBytes,
        warnings: noReduction
          ? [
              {
                code: "NO_SAFE_REDUCTION",
                message:
                  "No safe size reduction was available; the original source was preserved.",
              },
            ]
          : [],
      },
    };
  } catch (error) {
    return formatError(error);
  }
}
