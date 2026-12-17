import type { TextCaseMode } from "@/lib/tools/text/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface TextCaseConverterCopy {
  caseFormat: string;
}

export type TextCaseConverterModeLabels = Record<TextCaseMode, string>;

type TextCaseConverterCopyBundle = {
  ui: TextCaseConverterCopy;
  modes: TextCaseConverterModeLabels;
};

const zh: TextCaseConverterCopyBundle = {
  ui: {
    caseFormat: "转换格式",
  },
  modes: {
    uppercase: "大写",
    lowercase: "小写",
    "title-case": "标题格式",
    "sentence-case": "句首大写",
    "camel-case": "camelCase",
    "pascal-case": "PascalCase",
    "snake-case": "snake_case",
    "kebab-case": "kebab-case",
  },
};

const en: TextCaseConverterCopyBundle = {
  ui: {
    caseFormat: "Case format",
  },
  modes: {
    uppercase: "UPPERCASE",
    lowercase: "lowercase",
    "title-case": "Title Case",
    "sentence-case": "Sentence case",
    "camel-case": "camelCase",
    "pascal-case": "PascalCase",
    "snake-case": "snake_case",
    "kebab-case": "kebab-case",
  },
};

export const textCaseConverterCopyBundle: LocalizedCopy<TextCaseConverterCopyBundle> =
  {
    zh,
    en,
  };

export function textCaseConverterCopyFor(
  locale: Locale,
): TextCaseConverterCopy {
  return localizedCopy(locale, textCaseConverterCopyBundle).ui;
}

export function textCaseConverterModeLabelsFor(
  locale: Locale,
): TextCaseConverterModeLabels {
  return localizedCopy(locale, textCaseConverterCopyBundle).modes;
}
