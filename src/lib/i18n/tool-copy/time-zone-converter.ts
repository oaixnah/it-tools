import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface TimeZoneConverterCopy {
  sourceTimeZone: string;
  targetTimeZones: string;
  targetCount: string;
  searchTimeZones: string;
  noTimeZone: string;
  removeTimeZone: string;
  disambiguation: string;
  reject: string;
  earlier: string;
  later: string;
  localDateTime: string;
  localDateTimePlaceholder: string;
  convert: string;
  clear: string;
  explicitNotice: string;
  result: string;
  emptyResult: string;
  absoluteInstant: string;
  epochMilliseconds: string;
  source: string;
  targets: string;
  localTime: string;
  utcOffset: string;
  offsetDateTime: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  ambiguousTitle: string;
  ambiguousDescription: string;
  candidate: string;
  useEarlier: string;
  useLater: string;
  nonexistentTitle: string;
  nonexistentDescription: string;
  resolvedEarlier: string;
  resolvedLater: string;
}

export interface TimeZoneConverterErrorCopy {
  emptyLocalDateTime: string;
  limitLocalDateTime: string;
  invalidLocalDateTime: string;
  targetTimeZonesEmpty: string;
  unsupportedSourceTimeZone: string;
  unsupportedTargetTimeZone: string;
  invalidRequest: string;
}

type TimeZoneConverterCopyBundle = {
  ui: TimeZoneConverterCopy;
  errors: TimeZoneConverterErrorCopy;
};

const zh: TimeZoneConverterCopyBundle = {
  ui: {
    sourceTimeZone: "来源时区",
    targetTimeZones: "目标时区",
    targetCount: "选择目标时区（{count}/{limit}）",
    searchTimeZones: "搜索 IANA 时区…",
    noTimeZone: "没有匹配的时区。",
    removeTimeZone: "移除 {timeZone}",
    disambiguation: "重复时间策略",
    reject: "拒绝并显示候选",
    earlier: "使用较早时刻",
    later: "使用较晚时刻",
    localDateTime: "当地日期时间",
    localDateTimePlaceholder: "YYYY-MM-DDTHH:mm[:ss[.SSS]]",
    convert: "转换",
    clear: "清空",
    explicitNotice:
      "来源与目标均为显式 IANA 时区；重复或不存在的当地时间不会被静默调整。",
    result: "转换结果",
    emptyResult: "输入当地日期时间并转换后，将在这里显示绝对时刻和各时区结果。",
    absoluteInstant: "绝对时刻",
    epochMilliseconds: "Epoch 毫秒",
    source: "来源",
    targets: "目标",
    localTime: "当地时间",
    utcOffset: "UTC offset",
    offsetDateTime: "带 offset 时间",
    copyValue: "复制",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    ambiguousTitle: "当地时间重复",
    ambiguousDescription:
      "该当地时间对应两个绝对时刻。请选择较早或较晚候选，或更改策略后再次转换。",
    candidate: "候选 {index}",
    useEarlier: "使用较早候选",
    useLater: "使用较晚候选",
    nonexistentTitle: "当地时间不存在",
    nonexistentDescription:
      "该时间处于时区规则跳跃区间，未进行自动偏移。请选择另一个当地时间。",
    resolvedEarlier: "重复时间已显式解析为较早时刻。",
    resolvedLater: "重复时间已显式解析为较晚时刻。",
  },
  errors: {
    emptyLocalDateTime: "请输入当地日期时间。",
    limitLocalDateTime: "当地日期时间不能超过 {limit} 个字符。",
    invalidLocalDateTime:
      "当地日期时间无效。请使用 YYYY-MM-DDTHH:mm[:ss[.SSS]]，年份范围为 1970–9999。",
    targetTimeZonesEmpty: "请至少选择一个目标时区。",
    unsupportedSourceTimeZone: "来源时区不受当前浏览器支持。",
    unsupportedTargetTimeZone: "一个或多个目标时区不受当前浏览器支持。",
    invalidRequest: "时区转换请求无效。",
  },
};

const en: TimeZoneConverterCopyBundle = {
  ui: {
    sourceTimeZone: "Source time zone",
    targetTimeZones: "Target time zones",
    targetCount: "Select target time zones ({count}/{limit})",
    searchTimeZones: "Search IANA time zones…",
    noTimeZone: "No matching time zone.",
    removeTimeZone: "Remove {timeZone}",
    disambiguation: "Repeated-time policy",
    reject: "Reject and show candidates",
    earlier: "Use earlier instant",
    later: "Use later instant",
    localDateTime: "Local date and time",
    localDateTimePlaceholder: "YYYY-MM-DDTHH:mm[:ss[.SSS]]",
    convert: "Convert",
    clear: "Clear",
    explicitNotice:
      "Source and targets are explicit IANA time zones. Repeated or nonexistent local times are never adjusted silently.",
    result: "Conversion result",
    emptyResult:
      "Enter a local date and time to see the absolute instant and zoned results.",
    absoluteInstant: "Absolute instant",
    epochMilliseconds: "Epoch milliseconds",
    source: "Source",
    targets: "Targets",
    localTime: "Local time",
    utcOffset: "UTC offset",
    offsetDateTime: "Offset date-time",
    copyValue: "Copy",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
    ambiguousTitle: "Repeated local time",
    ambiguousDescription:
      "This local time maps to two absolute instants. Choose the earlier or later candidate, or change the policy and convert again.",
    candidate: "Candidate {index}",
    useEarlier: "Use earlier candidate",
    useLater: "Use later candidate",
    nonexistentTitle: "Local time does not exist",
    nonexistentDescription:
      "This time falls inside a time-zone rule gap. It was not shifted automatically; choose another local time.",
    resolvedEarlier:
      "The repeated time was explicitly resolved to the earlier instant.",
    resolvedLater:
      "The repeated time was explicitly resolved to the later instant.",
  },
  errors: {
    emptyLocalDateTime: "Enter the local date and time.",
    limitLocalDateTime:
      "The local date and time cannot exceed {limit} characters.",
    invalidLocalDateTime:
      "Invalid local date and time. Use YYYY-MM-DDTHH:mm[:ss[.SSS]] with a year from 1970–9999.",
    targetTimeZonesEmpty: "Select at least one target time zone.",
    unsupportedSourceTimeZone:
      "The source time zone is not supported by this browser.",
    unsupportedTargetTimeZone:
      "One or more target time zones are not supported by this browser.",
    invalidRequest: "Invalid time zone conversion request.",
  },
};

export const timeZoneConverterCopyBundle: LocalizedCopy<TimeZoneConverterCopyBundle> =
  {
    zh,
    en,
  };

export function timeZoneConverterCopyFor(
  locale: Locale,
): TimeZoneConverterCopy {
  return localizedCopy(locale, timeZoneConverterCopyBundle).ui;
}

export function timeZoneConverterErrorCopyFor(
  locale: Locale,
): TimeZoneConverterErrorCopy {
  return localizedCopy(locale, timeZoneConverterCopyBundle).errors;
}
