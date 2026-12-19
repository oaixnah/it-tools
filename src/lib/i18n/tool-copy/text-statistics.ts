import type { Locale } from "../config";
import {
  formatLocalizedCopy,
  localizedCopy,
  type LocalizedCopy,
} from "../copy";

export interface TextStatisticsCopy {
  results: string;
  readingSeconds: string;
  frequencyTitle: string;
  character: string;
  count: string;
  noCharacters: string;
}

export type TextStatisticsLabels = readonly [
  string,
  string,
  string,
  string,
  string,
  string,
];

export interface TextStatisticsReportCopy {
  labels: TextStatisticsLabels;
  duration(seconds: number): string;
  frequencyTitle: string;
}

interface TextStatisticsReportCopySource {
  labels: TextStatisticsLabels;
  duration: string;
  frequencyTitle: string;
}

type TextStatisticsCopyBundle = {
  ui: TextStatisticsCopy;
  statisticLabels: TextStatisticsLabels;
  report: TextStatisticsReportCopySource;
};

const zh: TextStatisticsCopyBundle = {
  ui: {
    results: "统计结果",
    readingSeconds: "{seconds} 秒",
    frequencyTitle: "字符频率（不含空白）",
    character: "字符",
    count: "次数",
    noCharacters: "暂无非空白字符",
  },
  statisticLabels: ["字符", "非空白字符", "词", "行", "UTF-8 字节", "阅读时间"],
  report: {
    labels: [
      "字符数",
      "非空白字符",
      "词数",
      "行数",
      "UTF-8 字节",
      "预计阅读时间",
    ],
    duration: "{seconds} 秒",
    frequencyTitle: "字符频率",
  },
};

const en: TextStatisticsCopyBundle = {
  ui: {
    results: "Statistics",
    readingSeconds: "{seconds} sec",
    frequencyTitle: "Character frequency (excluding whitespace)",
    character: "Character",
    count: "Count",
    noCharacters: "No non-whitespace characters",
  },
  statisticLabels: [
    "Characters",
    "Non-whitespace",
    "Words",
    "Lines",
    "UTF-8 bytes",
    "Reading time",
  ],
  report: {
    labels: [
      "Characters",
      "Non-whitespace characters",
      "Words",
      "Lines",
      "UTF-8 bytes",
      "Estimated reading time",
    ],
    duration: "{seconds} seconds",
    frequencyTitle: "Character frequency",
  },
};

export const textStatisticsCopyBundle: LocalizedCopy<TextStatisticsCopyBundle> =
  {
    zh,
    en,
  };

export function textStatisticsCopyFor(locale: Locale): TextStatisticsCopy {
  return localizedCopy(locale, textStatisticsCopyBundle).ui;
}

export function textStatisticsLabelsFor(locale: Locale): TextStatisticsLabels {
  return localizedCopy(locale, textStatisticsCopyBundle).statisticLabels;
}

export function textStatisticsReportCopyFor(
  locale: Locale,
): TextStatisticsReportCopy {
  const report = localizedCopy(locale, textStatisticsCopyBundle).report;
  return {
    labels: report.labels,
    duration: (seconds) => formatLocalizedCopy(report.duration, { seconds }),
    frequencyTitle: report.frequencyTitle,
  };
}
