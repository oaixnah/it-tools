import type { UnixTimeSourceFormat } from "@/lib/tools/unix-time/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface UnixTimeConverterCopy {
  inputFormat: string;
  unixMode: string;
  dateTimeMode: string;
  unit: string;
  seconds: string;
  milliseconds: string;
  input: string;
  unixPlaceholder: string;
  dateTimePlaceholder: string;
  convert: string;
  clear: string;
  result: string;
  emptyResult: string;
  unixSeconds: string;
  unixMilliseconds: string;
  iso8601: string;
  httpDate: string;
  source: string;
  precision: string;
  precisionSeconds: string;
  precisionMilliseconds: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  precisionWarning: string;
  explicitNotice: string;
}

export interface UnixTimeConverterErrorCopy {
  emptyInput: string;
  limitExceeded: string;
  invalidInput: string;
}

export type UnixTimeConverterSourceFormatCopy = Readonly<
  Record<UnixTimeSourceFormat, string>
>;

type UnixTimeConverterCopyBundle = {
  ui: UnixTimeConverterCopy;
  sourceFormats: UnixTimeConverterSourceFormatCopy;
  errors: UnixTimeConverterErrorCopy;
};

const zh: UnixTimeConverterCopyBundle = {
  ui: {
    inputFormat: "输入格式",
    unixMode: "Unix 时间戳",
    dateTimeMode: "日期时间",
    unit: "Unix 单位",
    seconds: "秒",
    milliseconds: "毫秒",
    input: "时间值",
    unixPlaceholder: "例如 1704067200 或 -0.001",
    dateTimePlaceholder: "例如 2024-01-01T08:00:00+08:00",
    convert: "转换",
    clear: "清空",
    result: "规范化结果",
    emptyResult: "输入时间值并点击转换后，将在这里显示 UTC 规范化结果。",
    unixSeconds: "Unix 秒",
    unixMilliseconds: "Unix 毫秒",
    iso8601: "ISO 8601 (UTC)",
    httpDate: "HTTP-date",
    source: "识别格式",
    precision: "源精度",
    precisionSeconds: "秒",
    precisionMilliseconds: "毫秒",
    copyValue: "复制",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    precisionWarning: "HTTP-date 只能表示整秒；该输出已舍弃毫秒精度。",
    explicitNotice:
      "只接受显式单位和时区；不会猜测 Unix 单位，也不会使用浏览器本地时区。",
  },
  sourceFormats: {
    "unix-seconds": "Unix 秒",
    "unix-milliseconds": "Unix 毫秒",
    rfc3339: "RFC 3339",
    "http-date": "HTTP-date",
  },
  errors: {
    emptyInput: "请输入要转换的时间值。",
    limitExceeded:
      "时间值不能超过 {limit} 个字符，且必须位于 JavaScript Date 范围内。",
    invalidInput:
      "时间值格式无效。请检查所选 Unix 单位，或输入带明确 offset 的 RFC 3339 / HTTP-date。",
  },
};

const en: UnixTimeConverterCopyBundle = {
  ui: {
    inputFormat: "Input format",
    unixMode: "Unix timestamp",
    dateTimeMode: "Date and time",
    unit: "Unix unit",
    seconds: "Seconds",
    milliseconds: "Milliseconds",
    input: "Time value",
    unixPlaceholder: "For example, 1704067200 or -0.001",
    dateTimePlaceholder: "For example, 2024-01-01T08:00:00+08:00",
    convert: "Convert",
    clear: "Clear",
    result: "Normalized result",
    emptyResult:
      "Enter a time value and choose Convert to see normalized UTC results.",
    unixSeconds: "Unix seconds",
    unixMilliseconds: "Unix milliseconds",
    iso8601: "ISO 8601 (UTC)",
    httpDate: "HTTP-date",
    source: "Detected format",
    precision: "Source precision",
    precisionSeconds: "Seconds",
    precisionMilliseconds: "Milliseconds",
    copyValue: "Copy",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
    precisionWarning:
      "HTTP-date represents whole seconds only; milliseconds are omitted from that output.",
    explicitNotice:
      "Units and time zones must be explicit. This tool never guesses Unix units or uses the browser's local time zone.",
  },
  sourceFormats: {
    "unix-seconds": "Unix seconds",
    "unix-milliseconds": "Unix milliseconds",
    rfc3339: "RFC 3339",
    "http-date": "HTTP-date",
  },
  errors: {
    emptyInput: "Enter a time value to convert.",
    limitExceeded:
      "The time value cannot exceed {limit} characters and must be within the JavaScript Date range.",
    invalidInput:
      "Invalid time value. Check the selected Unix unit or enter RFC 3339 / HTTP-date with an explicit offset.",
  },
};

export const unixTimeConverterCopyBundle: LocalizedCopy<UnixTimeConverterCopyBundle> =
  {
    zh,
    en,
  };

export function unixTimeConverterCopyFor(
  locale: Locale,
): UnixTimeConverterCopy {
  return localizedCopy(locale, unixTimeConverterCopyBundle).ui;
}

export function unixTimeConverterErrorCopyFor(
  locale: Locale,
): UnixTimeConverterErrorCopy {
  return localizedCopy(locale, unixTimeConverterCopyBundle).errors;
}

export function unixTimeConverterSourceFormatCopyFor(
  locale: Locale,
): UnixTimeConverterSourceFormatCopy {
  return localizedCopy(locale, unixTimeConverterCopyBundle).sourceFormats;
}
