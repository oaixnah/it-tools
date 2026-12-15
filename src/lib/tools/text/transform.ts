import type { Locale } from "@/lib/i18n/config";
import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maxTextInputBytes,
  type LineTransformOptions,
  type TextCaseMode,
  type TextStatistics,
  type TextToolRequest,
  type TextToolResponse,
} from "./types";

const wordPattern = /[\p{L}\p{M}\p{N}]+/gu;
const titleWordPattern = /\p{L}[\p{L}\p{M}\p{N}'’]*/gu;
const cjkPattern =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

function capitalize(value: string) {
  const characters = Array.from(value);
  return `${characters[0]?.toUpperCase() ?? ""}${characters.slice(1).join("").toLowerCase()}`;
}

function identifierWords(input: string) {
  return (
    input
      .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
      .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
      .match(wordPattern) ?? []
  );
}

export function convertTextCase(input: string, mode: TextCaseMode) {
  if (mode === "uppercase") return input.toUpperCase();
  if (mode === "lowercase") return input.toLowerCase();
  if (mode === "title-case") {
    return input.replace(titleWordPattern, (word) => capitalize(word));
  }
  if (mode === "sentence-case") {
    let sentenceStart = true;
    return Array.from(input)
      .map((character) => {
        if (/[.!?。！？]/u.test(character)) {
          sentenceStart = true;
          return character;
        }
        if (!/\p{L}/u.test(character)) return character;
        const next = sentenceStart
          ? character.toUpperCase()
          : character.toLowerCase();
        sentenceStart = false;
        return next;
      })
      .join("");
  }

  const words = identifierWords(input);
  if (mode === "snake-case")
    return words.map((word) => word.toLowerCase()).join("_");
  if (mode === "kebab-case")
    return words.map((word) => word.toLowerCase()).join("-");
  if (mode === "pascal-case") return words.map(capitalize).join("");
  return words
    .map((word, index) => (index === 0 ? word.toLowerCase() : capitalize(word)))
    .join("");
}

function splitLines(input: string) {
  const newline = input.includes("\r\n")
    ? "\r\n"
    : input.includes("\r") && !input.includes("\n")
      ? "\r"
      : "\n";
  const normalized = input.replace(/\r\n?|\n/g, "\n");
  const trailingNewline = normalized.endsWith("\n");
  const lines = normalized.split("\n");
  if (trailingNewline) lines.pop();
  return { lines, newline, trailingNewline };
}

function joinLines(lines: string[], newline: string, trailingNewline: boolean) {
  if (lines.length === 0) return "";
  return `${lines.join(newline)}${trailingNewline ? newline : ""}`;
}

export function transformLines(
  input: string,
  options: LineTransformOptions,
  locale: Locale = "en",
): ToolExecutionResult<string> {
  const { lines, newline, trailingNewline } = splitLines(input);
  let output: string[];

  switch (options.operation) {
    case "sort": {
      const collator = new Intl.Collator(locale, {
        numeric: true,
        sensitivity: "variant",
      });
      output = lines
        .map((line, index) => ({ line, index }))
        .sort((left, right) => {
          const comparison = collator.compare(left.line, right.line);
          const directed =
            options.direction === "ascending" ? comparison : -comparison;
          return directed || left.index - right.index;
        })
        .map(({ line }) => line);
      break;
    }
    case "deduplicate": {
      const seen = new Set<string>();
      output = lines.filter((line) => {
        if (seen.has(line)) return false;
        seen.add(line);
        return true;
      });
      break;
    }
    case "reverse":
      output = [...lines].reverse();
      break;
    case "filter": {
      if (!options.query) {
        return {
          ok: false,
          error: { code: "INVALID_INPUT", message: "Filter text is required." },
        };
      }
      const query = options.caseSensitive
        ? options.query
        : options.query.toLocaleLowerCase(locale);
      output = lines.filter((line) => {
        const source = options.caseSensitive
          ? line
          : line.toLocaleLowerCase(locale);
        const matches = source.includes(query);
        return options.mode === "include" ? matches : !matches;
      });
      break;
    }
    case "number": {
      if (!Number.isSafeInteger(options.start)) {
        return {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message: "Start must be an integer.",
          },
        };
      }
      output = lines.map(
        (line, index) => `${options.start + index}${options.separator}${line}`,
      );
      break;
    }
    case "affix":
      if (!options.prefix && !options.suffix) {
        return {
          ok: false,
          error: { code: "INVALID_INPUT", message: "Add a prefix or suffix." },
        };
      }
      output = lines.map((line) => `${options.prefix}${line}${options.suffix}`);
      break;
    case "remove-blank":
      output = lines.filter((line) => line.trim().length > 0);
      break;
    case "replace": {
      if (!options.search) {
        return {
          ok: false,
          error: { code: "INVALID_INPUT", message: "Search text is required." },
        };
      }
      if (options.caseSensitive) {
        output = lines.map((line) =>
          line.split(options.search).join(options.replacement),
        );
      } else {
        const escaped = options.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(escaped, "giu");
        output = lines.map((line) =>
          line.replace(pattern, () => options.replacement),
        );
      }
      break;
    }
  }

  return { ok: true, value: joinLines(output, newline, trailingNewline) };
}

function segmentGraphemes(input: string, locale: Locale) {
  if (typeof Intl.Segmenter === "undefined") return Array.from(input);
  return Array.from(
    new Intl.Segmenter(locale, { granularity: "grapheme" }).segment(input),
    ({ segment }) => segment,
  );
}

function segmentWords(input: string, locale: Locale) {
  if (typeof Intl.Segmenter === "undefined")
    return input.match(wordPattern) ?? [];
  return Array.from(
    new Intl.Segmenter(locale, { granularity: "word" }).segment(input),
  )
    .filter(({ isWordLike }) => isWordLike)
    .map(({ segment }) => segment);
}

export function analyzeText(
  input: string,
  locale: Locale = "en",
): TextStatistics {
  const graphemes = segmentGraphemes(input, locale);
  const words = segmentWords(input, locale);
  const frequency = new Map<string, number>();
  let charactersWithoutWhitespace = 0;
  let cjkCharacters = 0;

  for (const character of graphemes) {
    if (/^\s+$/u.test(character)) continue;
    charactersWithoutWhitespace += 1;
    if (cjkPattern.test(character)) cjkCharacters += 1;
    frequency.set(character, (frequency.get(character) ?? 0) + 1);
  }
  const nonCjkWords = words.filter((word) => !cjkPattern.test(word)).length;
  const readingMinutes = nonCjkWords / 200 + cjkCharacters / 500;

  return {
    characters: graphemes.length,
    charactersWithoutWhitespace,
    words: words.length,
    lines:
      input.length === 0 ? 0 : (input.match(/\r\n|\r|\n/g)?.length ?? 0) + 1,
    bytes: new TextEncoder().encode(input).byteLength,
    readingTimeSeconds:
      readingMinutes === 0 ? 0 : Math.max(1, Math.ceil(readingMinutes * 60)),
    frequency: Array.from(frequency, ([character, count], index) => ({
      character,
      count,
      index,
    }))
      .sort(
        (left, right) => right.count - left.count || left.index - right.index,
      )
      .map(({ character, count }) => ({ character, count })),
  };
}

export function formatTextAnalysis(statistics: TextStatistics, locale: Locale) {
  const labels =
    locale === "zh"
      ? ["字符数", "非空白字符", "词数", "行数", "UTF-8 字节", "预计阅读时间"]
      : [
          "Characters",
          "Non-whitespace characters",
          "Words",
          "Lines",
          "UTF-8 bytes",
          "Estimated reading time",
        ];
  const duration =
    locale === "zh"
      ? `${statistics.readingTimeSeconds} 秒`
      : `${statistics.readingTimeSeconds} seconds`;
  const summary = [
    statistics.characters,
    statistics.charactersWithoutWhitespace,
    statistics.words,
    statistics.lines,
    statistics.bytes,
    duration,
  ]
    .map((value, index) => `${labels[index]}: ${value}`)
    .join("\n");
  const frequencyTitle = locale === "zh" ? "字符频率" : "Character frequency";
  const frequencyLines = statistics.frequency.map(
    ({ character, count }) => `${JSON.stringify(character)}: ${count}`,
  );
  return `${summary}\n\n${frequencyTitle}\n${frequencyLines.join("\n")}`.trimEnd();
}

export function validateTextInput(text: string): ToolExecutionResult<string> {
  if (text.includes("\0")) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "The input appears to contain binary data.",
      },
    };
  }
  if (new TextEncoder().encode(text).byteLength > maxTextInputBytes) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "Text input must not exceed 5 MiB.",
      },
    };
  }
  return { ok: true, value: text };
}

export function executeTextTool(
  request: TextToolRequest,
): ToolExecutionResult<TextToolResponse> {
  const valid = validateTextInput(request.text);
  if (!valid.ok) return valid;
  if (request.kind === "case") {
    return {
      ok: true,
      value: {
        kind: "text",
        text: convertTextCase(request.text, request.mode),
      },
    };
  }
  if (request.kind === "lines") {
    const result = transformLines(
      request.text,
      request.options,
      request.locale,
    );
    return result.ok
      ? { ok: true, value: { kind: "text", text: result.value } }
      : result;
  }
  const statistics = analyzeText(request.text, request.locale);
  return {
    ok: true,
    value: {
      kind: "statistics",
      statistics,
      report: formatTextAnalysis(statistics, request.locale),
    },
  };
}
