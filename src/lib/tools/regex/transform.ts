import type { ToolExecutionResult } from "@/lib/tools/types";
import { validateTextInput } from "@/lib/tools/text/transform";
import {
  maxRegexMatches,
  type RegexCapture,
  type RegexRequest,
  type RegexResponse,
} from "./types";

const allowedFlags = new Set(["g", "i", "m", "s", "u", "y"]);

function invalid(message: string): ToolExecutionResult<RegexResponse> {
  return { ok: false, error: { code: "INVALID_EXPRESSION", message } };
}

function advanceStringIndex(text: string, index: number, unicode: boolean) {
  if (!unicode || index + 1 >= text.length) return index + 1;
  const first = text.charCodeAt(index);
  if (first < 0xd800 || first > 0xdbff) return index + 1;
  const second = text.charCodeAt(index + 1);
  return second >= 0xdc00 && second <= 0xdfff ? index + 2 : index + 1;
}

function collectCaptures(match: RegExpExecArray): RegexCapture[] {
  const captures = match.slice(1).map((value, index) => ({
    key: String(index + 1),
    value: value ?? null,
  }));
  for (const [key, value] of Object.entries(match.groups ?? {})) {
    captures.push({ key, value: value ?? null });
  }
  return captures;
}

export function executeRegex(
  request: RegexRequest,
): ToolExecutionResult<RegexResponse> {
  if (!request.pattern) return invalid("A regular expression is required.");
  const validText = validateTextInput(request.text);
  if (!validText.ok) return validText;

  const seen = new Set<string>();
  for (const flag of request.flags) {
    if (!allowedFlags.has(flag)) return invalid(`Unsupported flag: ${flag}`);
    if (seen.has(flag)) return invalid(`Duplicate flag: ${flag}`);
    seen.add(flag);
  }

  let expression: RegExp;
  try {
    expression = new RegExp(request.pattern, request.flags);
  } catch (error) {
    return invalid(error instanceof Error ? error.message : "Invalid pattern.");
  }

  const matches = [];
  let match: RegExpExecArray | null;
  do {
    match = expression.exec(request.text);
    if (!match) break;
    if (matches.length >= maxRegexMatches) {
      return {
        ok: false,
        error: {
          code: "LIMIT_EXCEEDED",
          message: `The expression produced more than ${maxRegexMatches.toLocaleString()} matches.`,
        },
      };
    }
    matches.push({
      index: match.index,
      length: match[0].length,
      value: match[0],
      captures: collectCaptures(match),
    });
    if (!expression.global) break;
    if (match[0].length === 0) {
      expression.lastIndex = advanceStringIndex(
        request.text,
        expression.lastIndex,
        expression.unicode,
      );
    }
  } while (match);

  return {
    ok: true,
    value: {
      matches,
      replaced: request.text.replace(
        new RegExp(request.pattern, request.flags),
        request.replacement,
      ),
    },
  };
}
