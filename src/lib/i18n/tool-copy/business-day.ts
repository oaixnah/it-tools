import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface BusinessDayCopy {
  mode: string;
  countMode: string;
  shiftMode: string;
  calculate: string;
  clear: string;
  startDate: string;
  endDate: string;
  businessDaysToShift: string;
  datePlaceholder: string;
  weekends: string;
  holidays: string;
  holidaysHint: string;
  holidaysPlaceholder: string;
  result: string;
  emptyCount: string;
  emptyShift: string;
  direction: string;
  forward: string;
  reverse: string;
  same: string;
  resultDate: string;
  businessDays: string;
  calendarDays: string;
  calendarDaysTraversed: string;
  weekendDays: string;
  holidayDays: string;
  skippedWeekendDays: string;
  skippedHolidayDays: string;
  requestedBusinessDays: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  ruleNotice: string;
  weekdays: readonly string[];
}

export interface BusinessDayErrorCopy {
  weekendDaysFull: string;
  holidaysLimit: string;
  holidaysInvalid: string;
  businessDaysLimit: string;
  businessDaysRange: string;
  businessDaysInvalid: string;
  startDateLabel: string;
  endDateLabel: string;
  dateEmpty: string;
  dateInvalid: string;
}

type BusinessDayCopyBundle = {
  ui: BusinessDayCopy;
  errors: BusinessDayErrorCopy;
};

const zh: BusinessDayCopyBundle = {
  ui: {
    mode: "计算类型",
    countMode: "区间统计",
    shiftMode: "日期推算",
    calculate: "计算",
    clear: "清空",
    startDate: "开始日期",
    endDate: "结束日期",
    businessDaysToShift: "推算工作日数",
    datePlaceholder: "YYYY-MM-DD",
    weekends: "周末",
    holidays: "节假日",
    holidaysHint: "每行一个 YYYY-MM-DD；空行会忽略，重复日期会自动去重。",
    holidaysPlaceholder: "2026-01-01\n2026-05-01",
    result: "计算结果",
    emptyCount:
      "输入开始和结束日期后，将显示闭区间内的工作日、周末和节假日数量。",
    emptyShift:
      "输入开始日期和有符号工作日数后，将显示推算日期和跳过的非工作日。",
    direction: "方向",
    forward: "正向",
    reverse: "反向",
    same: "不移动",
    resultDate: "结果日期",
    businessDays: "工作日",
    calendarDays: "自然日（含两端）",
    calendarDaysTraversed: "经过的自然日",
    weekendDays: "周末天数",
    holidayDays: "节假日天数",
    skippedWeekendDays: "跳过的周末",
    skippedHolidayDays: "跳过的节假日",
    requestedBusinessDays: "请求的工作日数",
    copyValue: "复制",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    ruleNotice:
      "区间统计包含开始和结束日期；反向区间保留方向。日期推算不计起始日，正数向后、负数向前，零保持原日期。节假日与周末重合时只按周末统计。",
    weekdays: ["周一", "周二", "周三", "周四", "周五", "周六", "周日"],
  },
  errors: {
    weekendDaysFull: "不能把一周七天全部设为周末；请至少保留一个工作日。",
    holidaysLimit: "节假日不能超过 {limit} 行。",
    holidaysInvalid:
      "节假日无效。请每行输入一个 YYYY-MM-DD，年份范围为 0001–9999。",
    businessDaysLimit: "推算工作日数超出支持范围。",
    businessDaysRange: "推算结果超出 0001-01-01 至 9999-12-31 的支持范围。",
    businessDaysInvalid: "推算工作日数必须是安全整数。",
    startDateLabel: "开始日期",
    endDateLabel: "结束日期",
    dateEmpty: "请输入{label}。",
    dateInvalid: "{label}无效。请使用 YYYY-MM-DD，年份范围为 0001–9999。",
  },
};

const en: BusinessDayCopyBundle = {
  ui: {
    mode: "Calculation type",
    countMode: "Range count",
    shiftMode: "Date shift",
    calculate: "Calculate",
    clear: "Clear",
    startDate: "Start date",
    endDate: "End date",
    businessDaysToShift: "Business days to shift",
    datePlaceholder: "YYYY-MM-DD",
    weekends: "Weekend days",
    holidays: "Holidays",
    holidaysHint:
      "One YYYY-MM-DD per line. Empty lines are ignored and duplicates are removed.",
    holidaysPlaceholder: "2026-01-01\n2026-05-01",
    result: "Calculation result",
    emptyCount:
      "Enter start and end dates to count business, weekend, and holiday days in the inclusive range.",
    emptyShift:
      "Enter a start date and signed business-day count to see the shifted date and skipped non-business days.",
    direction: "Direction",
    forward: "Forward",
    reverse: "Reverse",
    same: "No movement",
    resultDate: "Result date",
    businessDays: "Business days",
    calendarDays: "Calendar days (inclusive)",
    calendarDaysTraversed: "Calendar days traversed",
    weekendDays: "Weekend days",
    holidayDays: "Holiday days",
    skippedWeekendDays: "Skipped weekend days",
    skippedHolidayDays: "Skipped holiday days",
    requestedBusinessDays: "Requested business days",
    copyValue: "Copy",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
    ruleNotice:
      "Range counts include both endpoints and preserve reverse direction. Date shifts exclude the start date: positive moves forward, negative moves backward, and zero keeps the original date. Holidays that overlap weekends count only as weekends.",
    weekdays: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ],
  },
  errors: {
    weekendDaysFull:
      "Weekends cannot include all seven days; keep at least one business day.",
    holidaysLimit: "Holidays cannot exceed {limit} lines.",
    holidaysInvalid:
      "Invalid holiday. Enter one YYYY-MM-DD per line with a year from 0001–9999.",
    businessDaysLimit: "The business-day shift is outside the supported range.",
    businessDaysRange:
      "The shift result is outside 0001-01-01 through 9999-12-31.",
    businessDaysInvalid: "Business days must be a safe integer.",
    startDateLabel: "Start date",
    endDateLabel: "End date",
    dateEmpty: "Enter {label}.",
    dateInvalid: "Invalid {label}. Use YYYY-MM-DD with a year from 0001–9999.",
  },
};

export const businessDayCopyBundle: LocalizedCopy<BusinessDayCopyBundle> = {
  zh,
  en,
};

export function businessDayCopyFor(locale: Locale): BusinessDayCopy {
  return localizedCopy(locale, businessDayCopyBundle).ui;
}

export function businessDayErrorCopyFor(locale: Locale): BusinessDayErrorCopy {
  return localizedCopy(locale, businessDayCopyBundle).errors;
}
