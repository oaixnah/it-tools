import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CountdownCopy {
  targetTimeZone: string;
  searchTimeZones: string;
  noTimeZone: string;
  disambiguation: string;
  reject: string;
  earlier: string;
  later: string;
  targetLocalDateTime: string;
  targetPlaceholder: string;
  start: string;
  clear: string;
  ruleNotice: string;
  result: string;
  emptyResult: string;
  future: string;
  past: string;
  now: string;
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  milliseconds: string;
  targetInstant: string;
  targetZonedTime: string;
  signedDifference: string;
  absoluteDifference: string;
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

export interface CountdownErrorCopy {
  emptyTargetLocalDateTime: string;
  limitTargetLocalDateTime: string;
  invalidTargetLocalDateTime: string;
  unsupportedTargetTimeZone: string;
  invalidRequest: string;
}

type CountdownCopyBundle = {
  ui: CountdownCopy;
  errors: CountdownErrorCopy;
};

const zh: CountdownCopyBundle = {
  ui: {
    targetTimeZone: "目标时区",
    searchTimeZones: "搜索 IANA 时区…",
    noTimeZone: "没有匹配的时区。",
    disambiguation: "重复时间策略",
    reject: "拒绝并显示候选",
    earlier: "使用较早时刻",
    later: "使用较晚时刻",
    targetLocalDateTime: "目标当地日期时间",
    targetPlaceholder: "YYYY-MM-DDTHH:mm[:ss[.SSS]]",
    start: "开始",
    clear: "清空",
    ruleNotice:
      "目标使用显式 IANA 时区；重复或不存在的当地时间不会被静默调整。一天固定为 24 小时。",
    result: "倒计时结果",
    emptyResult: "输入目标当地时间并开始后，将在这里显示实时倒计时。",
    future: "距离目标",
    past: "目标已过去",
    now: "目标时刻",
    days: "天",
    hours: "小时",
    minutes: "分钟",
    seconds: "秒",
    milliseconds: "毫秒",
    targetInstant: "目标绝对时刻",
    targetZonedTime: "目标带 offset 时间",
    signedDifference: "有符号毫秒差",
    absoluteDifference: "绝对毫秒差",
    copyValue: "复制",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    ambiguousTitle: "目标当地时间重复",
    ambiguousDescription: "该当地时间对应两个绝对时刻。请选择较早或较晚候选。",
    candidate: "候选 {index}",
    useEarlier: "使用较早候选",
    useLater: "使用较晚候选",
    nonexistentTitle: "目标当地时间不存在",
    nonexistentDescription:
      "该时间处于时区规则跳跃区间，未进行自动偏移。请选择另一个当地时间。",
    resolvedEarlier: "重复时间已显式解析为较早时刻。",
    resolvedLater: "重复时间已显式解析为较晚时刻。",
  },
  errors: {
    emptyTargetLocalDateTime: "请输入目标当地日期时间。",
    limitTargetLocalDateTime: "目标当地日期时间不能超过 {limit} 个字符。",
    invalidTargetLocalDateTime:
      "目标当地日期时间无效。请使用 YYYY-MM-DDTHH:mm[:ss[.SSS]]，年份范围为 1970–9999。",
    unsupportedTargetTimeZone: "目标时区不受当前浏览器支持。",
    invalidRequest: "倒计时请求无效。",
  },
};

const en: CountdownCopyBundle = {
  ui: {
    targetTimeZone: "Target time zone",
    searchTimeZones: "Search IANA time zones…",
    noTimeZone: "No matching time zone.",
    disambiguation: "Repeated-time policy",
    reject: "Reject and show candidates",
    earlier: "Use earlier instant",
    later: "Use later instant",
    targetLocalDateTime: "Target local date and time",
    targetPlaceholder: "YYYY-MM-DDTHH:mm[:ss[.SSS]]",
    start: "Start",
    clear: "Clear",
    ruleNotice:
      "The target uses an explicit IANA time zone. Repeated or nonexistent local times are never adjusted silently. A day is fixed at 24 hours.",
    result: "Countdown result",
    emptyResult:
      "Enter a target local time and start to see the live countdown.",
    future: "Until target",
    past: "Since target",
    now: "Target time",
    days: "Days",
    hours: "Hours",
    minutes: "Minutes",
    seconds: "Seconds",
    milliseconds: "Milliseconds",
    targetInstant: "Target instant",
    targetZonedTime: "Target offset date-time",
    signedDifference: "Signed difference milliseconds",
    absoluteDifference: "Absolute difference milliseconds",
    copyValue: "Copy",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
    ambiguousTitle: "Repeated target local time",
    ambiguousDescription:
      "This local time maps to two absolute instants. Choose the earlier or later candidate.",
    candidate: "Candidate {index}",
    useEarlier: "Use earlier candidate",
    useLater: "Use later candidate",
    nonexistentTitle: "Target local time does not exist",
    nonexistentDescription:
      "This time falls inside a time-zone rule gap. It was not shifted automatically; choose another local time.",
    resolvedEarlier:
      "The repeated time was explicitly resolved to the earlier instant.",
    resolvedLater:
      "The repeated time was explicitly resolved to the later instant.",
  },
  errors: {
    emptyTargetLocalDateTime: "Enter the target local date and time.",
    limitTargetLocalDateTime:
      "The target local date and time cannot exceed {limit} characters.",
    invalidTargetLocalDateTime:
      "Invalid target local date and time. Use YYYY-MM-DDTHH:mm[:ss[.SSS]] with a year from 1970–9999.",
    unsupportedTargetTimeZone:
      "The target time zone is not supported by this browser.",
    invalidRequest: "Invalid countdown request.",
  },
};

export const countdownCopyBundle: LocalizedCopy<CountdownCopyBundle> = {
  zh,
  en,
};

export function countdownCopyFor(locale: Locale): CountdownCopy {
  return localizedCopy(locale, countdownCopyBundle).ui;
}

export function countdownErrorCopyFor(locale: Locale): CountdownErrorCopy {
  return localizedCopy(locale, countdownCopyBundle).errors;
}
