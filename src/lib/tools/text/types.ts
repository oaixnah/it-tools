import type { Locale } from "@/lib/i18n/config";

export const maxTextInputBytes = 5 * 1024 * 1024;

export type TextCaseMode =
  | "uppercase"
  | "lowercase"
  | "title-case"
  | "sentence-case"
  | "camel-case"
  | "pascal-case"
  | "snake-case"
  | "kebab-case";

export type LineTransformOptions =
  | { operation: "sort"; direction: "ascending" | "descending" }
  | { operation: "deduplicate" }
  | { operation: "reverse" }
  | {
      operation: "filter";
      query: string;
      mode: "include" | "exclude";
      caseSensitive: boolean;
    }
  | { operation: "number"; start: number; separator: string }
  | { operation: "affix"; prefix: string; suffix: string }
  | { operation: "remove-blank" }
  | {
      operation: "replace";
      search: string;
      replacement: string;
      caseSensitive: boolean;
    };

export interface CharacterFrequency {
  character: string;
  count: number;
}

export interface TextStatistics {
  characters: number;
  charactersWithoutWhitespace: number;
  words: number;
  lines: number;
  bytes: number;
  readingTimeSeconds: number;
  frequency: CharacterFrequency[];
}

export type TextToolRequest =
  | { kind: "case"; text: string; mode: TextCaseMode }
  | {
      kind: "lines";
      text: string;
      options: LineTransformOptions;
      locale: Locale;
    }
  | { kind: "statistics"; text: string; locale: Locale };

export type TextToolResponse =
  | { kind: "text"; text: string }
  | { kind: "statistics"; statistics: TextStatistics; report: string };
