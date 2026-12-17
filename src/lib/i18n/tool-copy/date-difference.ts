import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface DateDifferenceCopy {
  mode: string;
  differenceMode: string;
  ageMode: string;
  calculate: string;
  clear: string;
  startDate: string;
  endDate: string;
  birthDate: string;
  asOfDate: string;
  datePlaceholder: string;
  result: string;
  emptyDifference: string;
  emptyAge: string;
  direction: string;
  forward: string;
  reverse: string;
  same: string;
  signedDays: string;
  absoluteDays: string;
  totalDays: string;
  calendarSpan: string;
  completeAge: string;
  years: string;
  months: string;
  days: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  ruleNotice: string;
}

export interface DateDifferenceErrorCopy {
  startDateLabel: string;
  endDateLabel: string;
  birthDateLabel: string;
  asOfDateLabel: string;
  dateLabel: string;
  asOfBeforeBirth: string;
  emptyDate: string;
  limitDate: string;
  invalidDate: string;
}

type DateDifferenceCopyBundle = {
  ui: DateDifferenceCopy;
  errors: DateDifferenceErrorCopy;
};

const zh: DateDifferenceCopyBundle = {
  ui: {
    mode: "计算类型",
    differenceMode: "日期差",
    ageMode: "年龄",
    calculate: "计算",
    clear: "清空",
    startDate: "开始日期",
    endDate: "结束日期",
    birthDate: "出生日期",
    asOfDate: "截至日期",
    datePlaceholder: "YYYY-MM-DD",
    result: "计算结果",
    emptyDifference:
      "输入开始和结束日期后，将在这里显示方向、总天数和日历跨度。",
    emptyAge: "输入出生和截至日期后，将在这里显示完整年龄和累计天数。",
    direction: "方向",
    forward: "正向",
    reverse: "反向",
    same: "同一天",
    signedDays: "有符号总天数",
    absoluteDays: "绝对总天数",
    totalDays: "累计天数",
    calendarSpan: "日历跨度",
    completeAge: "完整年龄",
    years: "年",
    months: "个月",
    days: "天",
    copyValue: "复制",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    ruleNotice:
      "日历跨度采用月末约束规则：月末会约束到目标月最后一天，闰日生日在非闰年按 2 月 28 日计算。结果不代表特定司法辖区的法定年龄。",
  },
  errors: {
    startDateLabel: "开始日期",
    endDateLabel: "结束日期",
    birthDateLabel: "出生日期",
    asOfDateLabel: "截至日期",
    dateLabel: "日期",
    asOfBeforeBirth: "截至日期不能早于出生日期。",
    emptyDate: "请输入{label}。",
    limitDate: "{label}不能超过 {limit} 个字符。",
    invalidDate: "{label}无效。请使用 YYYY-MM-DD，年份范围为 0001–9999。",
  },
};

const en: DateDifferenceCopyBundle = {
  ui: {
    mode: "Calculation type",
    differenceMode: "Date difference",
    ageMode: "Age",
    calculate: "Calculate",
    clear: "Clear",
    startDate: "Start date",
    endDate: "End date",
    birthDate: "Birth date",
    asOfDate: "As-of date",
    datePlaceholder: "YYYY-MM-DD",
    result: "Calculation result",
    emptyDifference:
      "Enter start and end dates to see the direction, total days, and calendar span.",
    emptyAge:
      "Enter birth and as-of dates to see the complete age and elapsed days.",
    direction: "Direction",
    forward: "Forward",
    reverse: "Reverse",
    same: "Same day",
    signedDays: "Signed total days",
    absoluteDays: "Absolute total days",
    totalDays: "Total days",
    calendarSpan: "Calendar span",
    completeAge: "Complete age",
    years: "years",
    months: "months",
    days: "days",
    copyValue: "Copy",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
    ruleNotice:
      "Calendar spans constrain month ends to the last valid target date. Leap-day birthdays use February 28 in non-leap years. Results are not a legal-age determination for any jurisdiction.",
  },
  errors: {
    startDateLabel: "Start date",
    endDateLabel: "End date",
    birthDateLabel: "Birth date",
    asOfDateLabel: "As-of date",
    dateLabel: "Date",
    asOfBeforeBirth: "The as-of date cannot be earlier than the birth date.",
    emptyDate: "Enter {label}.",
    limitDate: "{label} cannot exceed {limit} characters.",
    invalidDate: "Invalid {label}. Use YYYY-MM-DD with a year from 0001–9999.",
  },
};

export const dateDifferenceCopyBundle: LocalizedCopy<DateDifferenceCopyBundle> =
  {
    zh,
    en,
  };

export function dateDifferenceCopyFor(locale: Locale): DateDifferenceCopy {
  return localizedCopy(locale, dateDifferenceCopyBundle).ui;
}

export function dateDifferenceErrorCopyFor(
  locale: Locale,
): DateDifferenceErrorCopy {
  return localizedCopy(locale, dateDifferenceCopyBundle).errors;
}
