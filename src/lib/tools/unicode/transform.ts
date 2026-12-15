import { analyse } from "chardet";
import { validateTextInput } from "@/lib/tools/text/transform";
import type { ToolExecutionResult } from "@/lib/tools/types";
import unicodeJson from "./unicode-data.generated.json";
import type {
  EncodingCandidate,
  UnicodeCharacterDetails,
  UnicodeFinding,
  UnicodeRisk,
  UnicodeToolRequest,
  UnicodeToolResponse,
} from "./types";

type Range = [number, number, string];
interface UnicodeData {
  version: string;
  names: Range[];
  aliases: Record<string, string[]>;
  categories: Range[];
  bidiClasses: Range[];
  scripts: Range[];
  blocks: Range[];
}

const unicodeData = unicodeJson as unknown as UnicodeData;
const maximumFindings = 10_000;

function rangeValue(ranges: Range[], codePoint: number, fallback: string) {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const range = ranges[middle];
    if (!range) break;
    if (codePoint < range[0]) high = middle - 1;
    else if (codePoint > range[1]) low = middle + 1;
    else return range[2];
  }
  return fallback;
}

function codeLabel(codePoint: number) {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;
}

const hangulLeading = [
  "G",
  "GG",
  "N",
  "D",
  "DD",
  "R",
  "M",
  "B",
  "BB",
  "S",
  "SS",
  "",
  "J",
  "JJ",
  "C",
  "K",
  "T",
  "P",
  "H",
];
const hangulVowel = [
  "A",
  "AE",
  "YA",
  "YAE",
  "EO",
  "E",
  "YEO",
  "YE",
  "O",
  "WA",
  "WAE",
  "OE",
  "YO",
  "U",
  "WEO",
  "WE",
  "WI",
  "YU",
  "EU",
  "YI",
  "I",
];
const hangulTrailing = [
  "",
  "G",
  "GG",
  "GS",
  "N",
  "NJ",
  "NH",
  "D",
  "L",
  "LG",
  "LM",
  "LB",
  "LS",
  "LT",
  "LP",
  "LH",
  "M",
  "B",
  "BS",
  "S",
  "SS",
  "NG",
  "J",
  "C",
  "K",
  "T",
  "P",
  "H",
];

function canonicalName(codePoint: number) {
  const base = rangeValue(unicodeData.names, codePoint, "");
  const hex = codePoint.toString(16).toUpperCase();
  if (base === "CJK Ideograph" || base.startsWith("CJK Ideograph Extension"))
    return `CJK UNIFIED IDEOGRAPH-${hex}`;
  if (base === "CJK Compatibility Ideograph")
    return `CJK COMPATIBILITY IDEOGRAPH-${hex}`;
  if (base === "Tangut Ideograph") return `TANGUT IDEOGRAPH-${hex}`;
  if (
    base === "Hangul Syllable" &&
    codePoint >= 0xac00 &&
    codePoint <= 0xd7a3
  ) {
    const index = codePoint - 0xac00;
    const leading = Math.floor(index / 588);
    const vowel = Math.floor((index % 588) / 28);
    const trailing = index % 28;
    return `HANGUL SYLLABLE ${hangulLeading[leading]}${hangulVowel[vowel]}${hangulTrailing[trailing]}`;
  }
  if (base.includes("Private Use")) return `<private-use-${hex}>`;
  if (base === "<control>")
    return unicodeData.aliases[String(codePoint)]?.[0] ?? `<control-${hex}>`;
  return base || `<reserved-${hex}>`;
}

function details(codePoint: number): UnicodeCharacterDetails {
  const character = String.fromCodePoint(codePoint);
  const utf8 = Array.from(new TextEncoder().encode(character), (value) =>
    value.toString(16).toUpperCase().padStart(2, "0"),
  ).join(" ");
  const utf16 = Array.from({ length: character.length }, (_, index) =>
    character.charCodeAt(index).toString(16).toUpperCase().padStart(4, "0"),
  ).join(" ");
  const hex = codePoint.toString(16).toUpperCase();
  return {
    character,
    codePoint,
    code: codeLabel(codePoint),
    name: canonicalName(codePoint),
    aliases: unicodeData.aliases[String(codePoint)] ?? [],
    category: rangeValue(unicodeData.categories, codePoint, "Unassigned"),
    script: rangeValue(unicodeData.scripts, codePoint, "Unknown"),
    block: rangeValue(unicodeData.blocks, codePoint, "No_Block"),
    bidiClass: rangeValue(unicodeData.bidiClasses, codePoint, "Unknown"),
    utf8,
    utf16,
    htmlEscape: `&#x${hex};`,
    cssEscape: `\\${hex} `,
    javascriptEscape: `\\u{${hex}}`,
  };
}

function parseCodePoint(query: string) {
  if (Array.from(query).length === 1) return query.codePointAt(0);
  const trimmed = query.trim();
  const explicitHex = /^(?:U\+|0x)([0-9A-F]{1,6})$/iu.exec(trimmed);
  if (explicitHex) return Number.parseInt(explicitHex[1] ?? "", 16);
  if (
    /^[0-9A-F]{4,6}$/iu.test(trimmed) &&
    (/^[0]/u.test(trimmed) || /[A-F]/iu.test(trimmed))
  )
    return Number.parseInt(trimmed, 16);
  if (/^[0-9]+$/u.test(trimmed)) return Number.parseInt(trimmed, 10);
  return undefined;
}

function hangulNameCodePoint(normalized: string) {
  const suffix = /^HANGUL SYLLABLE (.+)$/u.exec(normalized)?.[1];
  if (!suffix) return undefined;
  for (const [leadingIndex, leading] of hangulLeading.entries()) {
    if (!suffix.startsWith(leading)) continue;
    const afterLeading = leading.length;
    for (const [vowelIndex, vowel] of hangulVowel.entries()) {
      if (!suffix.startsWith(vowel, afterLeading)) continue;
      const trailing = suffix.slice(afterLeading + vowel.length);
      const trailingIndex = hangulTrailing.indexOf(trailing);
      if (trailingIndex < 0) continue;
      return 0xac00 + (leadingIndex * 21 + vowelIndex) * 28 + trailingIndex;
    }
  }
  return undefined;
}

function generatedNameCodePoint(normalized: string) {
  const hangul = hangulNameCodePoint(normalized);
  if (hangul !== undefined) return hangul;
  const generated =
    /^(?:CJK UNIFIED IDEOGRAPH|CJK COMPATIBILITY IDEOGRAPH|TANGUT IDEOGRAPH)-([0-9A-F]+)$/u.exec(
      normalized,
    );
  if (!generated) return undefined;
  const codePoint = Number.parseInt(generated[1]!, 16);
  if (codePoint < 0 || codePoint > 0x10ffff) return undefined;
  return canonicalName(codePoint).toLocaleUpperCase() === normalized
    ? codePoint
    : undefined;
}

function lookup(query: string, requestedLimit = 100) {
  const limit = Math.max(1, Math.min(100, Math.floor(requestedLimit)));
  const codePoint = parseCodePoint(query);
  if (codePoint !== undefined) {
    if (codePoint < 0 || codePoint > 0x10ffff) return [];
    return [details(codePoint)];
  }
  const normalized = query.trim().toLocaleUpperCase();
  if (!normalized) return [];
  const generated = generatedNameCodePoint(normalized);
  if (generated !== undefined) return [details(generated)];
  const results: UnicodeCharacterDetails[] = [];
  const seen = new Set<number>();
  for (const range of unicodeData.names) {
    const aliases = unicodeData.aliases[String(range[0])] ?? [];
    if (
      canonicalName(range[0]).includes(normalized) ||
      aliases.some((alias) => alias.toLocaleUpperCase().includes(normalized))
    ) {
      results.push(details(range[0]));
      seen.add(range[0]);
      if (results.length >= limit) return results;
    }
  }
  for (const [rawCodePoint, aliases] of Object.entries(unicodeData.aliases)) {
    const value = Number(rawCodePoint);
    if (seen.has(value)) continue;
    if (
      aliases.some((alias) => alias.toLocaleUpperCase().includes(normalized))
    ) {
      results.push(details(value));
      if (results.length >= limit) break;
    }
  }
  return results;
}

function isNoncharacter(codePoint: number) {
  return (
    (codePoint >= 0xfdd0 && codePoint <= 0xfdef) ||
    (codePoint & 0xffff) === 0xfffe ||
    (codePoint & 0xffff) === 0xffff
  );
}

function isPrivateUse(codePoint: number) {
  return (
    (codePoint >= 0xe000 && codePoint <= 0xf8ff) ||
    (codePoint >= 0xf0000 && codePoint <= 0xffffd) ||
    (codePoint >= 0x100000 && codePoint <= 0x10fffd)
  );
}

function findingReason(
  codePoint: number,
  category: string,
  context: { previous?: string; next?: string },
): { reason: string; risk: UnicodeRisk } | null {
  if (codePoint >= 0xd800 && codePoint <= 0xdfff)
    return { reason: "Unpaired UTF-16 surrogate", risk: "high" };
  if (
    [
      0x061c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066,
      0x2067, 0x2068, 0x2069,
    ].includes(codePoint)
  )
    return { reason: "Bidirectional control character", risk: "high" };
  if (isNoncharacter(codePoint))
    return { reason: "Unicode noncharacter", risk: "high" };
  if (isPrivateUse(codePoint))
    return { reason: "Private-use code point", risk: "medium" };
  if (codePoint === 0x200d) {
    const emojiSequence =
      !!context.previous &&
      !!context.next &&
      /\p{Emoji}/u.test(context.previous) &&
      /\p{Emoji}/u.test(context.next);
    return emojiSequence
      ? { reason: "Emoji zero-width joiner", risk: "info" }
      : {
          reason: "Zero-width joiner outside an Emoji sequence",
          risk: "medium",
        };
  }
  if (
    (codePoint >= 0xfe00 && codePoint <= 0xfe0f) ||
    (codePoint >= 0xe0100 && codePoint <= 0xe01ef)
  ) {
    const emojiSequence =
      !!context.previous && /\p{Emoji}/u.test(context.previous);
    return emojiSequence
      ? { reason: "Emoji presentation selector", risk: "info" }
      : { reason: "Variation selector", risk: "medium" };
  }
  if ([0x200b, 0x200c, 0x2060, 0xfeff].includes(codePoint))
    return { reason: "Zero-width or word-joining character", risk: "medium" };
  if (
    /Separator/u.test(category) ||
    (/^\s$/u.test(String.fromCodePoint(codePoint)) &&
      ![0x09, 0x0a, 0x0d, 0x20].includes(codePoint))
  )
    return { reason: "Special whitespace character", risk: "medium" };
  if (category === "Control" && ![0x09, 0x0a, 0x0d].includes(codePoint))
    return { reason: "Control character", risk: "medium" };
  if (category === "Format")
    return { reason: "Invisible formatting character", risk: "medium" };
  return null;
}

function inspect(text: string) {
  const findings: UnicodeFinding[] = [];
  const counts: Record<UnicodeRisk, number> = { high: 0, medium: 0, info: 0 };
  let totalFindings = 0;
  let utf16Offset = 0;
  let codePointIndex = 0;
  let line = 1;
  let column = 1;
  let escapedText = "";
  const characters = Array.from(text);
  for (const [index, character] of characters.entries()) {
    const codePoint = character.codePointAt(0) ?? 0;
    const category = rangeValue(
      unicodeData.categories,
      codePoint,
      "Unassigned",
    );
    const classification = findingReason(codePoint, category, {
      previous: characters[index - 1],
      next: characters[index + 1],
    });
    if (classification) {
      totalFindings += 1;
      counts[classification.risk] += 1;
      const item = {
        code: codeLabel(codePoint),
        name: canonicalName(codePoint),
        category,
        reason: classification.reason,
        risk: classification.risk,
        utf16Offset,
        codePointIndex,
        line,
        column,
      } satisfies UnicodeFinding;
      if (findings.length < maximumFindings) findings.push(item);
      escapedText += `⟦${item.code} ${item.name}⟧`;
    } else {
      escapedText += character;
    }
    utf16Offset += character.length;
    codePointIndex += 1;
    if (character === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return {
    findings,
    counts,
    totalFindings,
    escapedText,
    truncated: totalFindings > findings.length,
  };
}

function bomName(bytes: Uint8Array) {
  const starts = (...values: number[]) =>
    values.every((value, index) => bytes[index] === value);
  if (starts(0x00, 0x00, 0xfe, 0xff)) return "UTF-32BE";
  if (starts(0xff, 0xfe, 0x00, 0x00)) return "UTF-32LE";
  if (starts(0xef, 0xbb, 0xbf)) return "UTF-8";
  if (starts(0xfe, 0xff)) return "UTF-16BE";
  if (starts(0xff, 0xfe)) return "UTF-16LE";
  return null;
}

function detectEncoding(bytes: Uint8Array, fileName: string) {
  const bom = bomName(bytes);
  const asciiOnly = bytes.every((value) => value < 0x80);
  let strictUtf8 = false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    strictUtf8 = true;
  } catch {
    strictUtf8 = false;
  }
  const candidates: EncodingCandidate[] = analyse(bytes)
    .slice(0, 5)
    .map((candidate) => ({
      name: candidate.name,
      confidence: candidate.confidence,
      ...(candidate.lang ? { language: candidate.lang } : {}),
    }));
  if (bom && candidates[0]?.name !== bom)
    candidates.unshift({ name: bom, confidence: 100 });
  else if (strictUtf8 && !asciiOnly && candidates[0]?.name !== "UTF-8")
    candidates.unshift({ name: "UTF-8", confidence: 100 });
  const warnings: string[] = [];
  if (asciiOnly)
    warnings.push(
      "ASCII bytes are also valid UTF-8; the exact declared encoding cannot be inferred.",
    );
  if (bytes.length < 20)
    warnings.push(
      "The sample is short, so heuristic confidence may be unreliable.",
    );
  if (!bom)
    warnings.push(
      "No byte-order mark was found; non-Unicode candidates are heuristic estimates.",
    );
  if (!bom && bytes.some((value) => value === 0))
    warnings.push(
      "NUL bytes may indicate UTF-16/UTF-32 or non-text binary data.",
    );
  return {
    fileName,
    byteLength: bytes.byteLength,
    bom,
    strictUtf8,
    asciiOnly,
    candidates: candidates.slice(0, 5),
    warnings,
    hexPreview: Array.from(bytes.slice(0, 64), (value) =>
      value.toString(16).toUpperCase().padStart(2, "0"),
    ).join(" "),
  };
}

export function executeUnicodeTool(
  request: UnicodeToolRequest,
): ToolExecutionResult<UnicodeToolResponse> {
  if (request.kind === "lookup") {
    const results = lookup(request.query, request.limit);
    if (!request.query.trim() && Array.from(request.query).length !== 1)
      return {
        ok: false,
        error: {
          code: "EMPTY_INPUT",
          message: "A character, code point, or name is required.",
        },
      };
    return {
      ok: true,
      value: {
        kind: request.kind,
        unicodeVersion: unicodeData.version,
        results,
        truncated: results.length === Math.min(100, request.limit ?? 100),
      },
    };
  }
  if (request.kind === "inspect") {
    const valid = validateTextInput(request.text);
    if (!valid.ok) return valid;
    if (!request.text)
      return {
        ok: false,
        error: { code: "EMPTY_INPUT", message: "Text is required." },
      };
    return {
      ok: true,
      value: {
        kind: request.kind,
        unicodeVersion: unicodeData.version,
        ...inspect(request.text),
      },
    };
  }
  if (request.bytes.byteLength === 0)
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", message: "The file is empty." },
    };
  if (request.bytes.byteLength > 5 * 1024 * 1024)
    return {
      ok: false,
      error: { code: "LIMIT_EXCEEDED", message: "Files are limited to 5 MiB." },
    };
  return {
    ok: true,
    value: {
      kind: request.kind,
      ...detectEncoding(request.bytes, request.fileName),
    },
  };
}
