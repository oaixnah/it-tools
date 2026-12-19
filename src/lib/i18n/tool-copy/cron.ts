import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CronCopy {
  mode: string;
  modes: {
    expression: string;
    builder: string;
  };
  timeZone: string;
  searchTimeZones: string;
  noTimeZone: string;
  count: string;
  run: string;
  buildRun: string;
  clear: string;
  input: string;
  result: string;
  expression: string;
  expressionPlaceholder: string;
  referenceInstant: string;
  useNow: string;
  fields: {
    minute: string;
    hour: string;
    dayOfMonth: string;
    month: string;
    dayOfWeek: string;
  };
  normalized: string;
  dayMatching: string;
  dayRules: {
    any: string;
    "day-of-month": string;
    "day-of-week": string;
    or: string;
  };
  parsedFields: string;
  executions: string;
  execution: string;
  isoInstant: string;
  localTime: string;
  utcOffset: string;
  noExecutions: string;
  exhausted: string;
  emptyResult: string;
  notice: string;
  copy: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface CronErrorCopy {
  expressionEmptyInput: string;
  expressionLimit: string;
  expressionUnsupported: string;
  expressionInvalid: string;
  fieldInvalid: string;
  minuteLabel: string;
  hourLabel: string;
  dayOfMonthLabel: string;
  monthLabel: string;
  dayOfWeekLabel: string;
  referenceInstantInvalid: string;
  timeZoneInvalid: string;
  countInvalid: string;
  fallback: string;
}

type CronCopyBundle = {
  ui: CronCopy;
  errors: CronErrorCopy;
};

const zh: CronCopyBundle = {
  ui: {
    mode: "输入模式",
    modes: {
      expression: "完整表达式",
      builder: "五字段生成器",
    },
    timeZone: "IANA 时区",
    searchTimeZones: "搜索 IANA 时区…",
    noTimeZone: "没有匹配的时区。",
    count: "预览数量",
    run: "解析并预览",
    buildRun: "生成并预览",
    clear: "清空",
    input: "Cron 输入",
    result: "解析与执行预览",
    expression: "Cron 表达式",
    expressionPlaceholder: "*/15 9-17 * * MON-FRI",
    referenceInstant: "参考绝对时刻",
    useNow: "使用当前时刻",
    fields: {
      minute: "分钟",
      hour: "小时",
      dayOfMonth: "月中日期",
      month: "月份",
      dayOfWeek: "星期",
    },
    normalized: "规范表达式",
    dayMatching: "日期匹配规则",
    dayRules: {
      any: "每天",
      "day-of-month": "仅月中日期",
      "day-of-week": "仅星期",
      or: "月中日期或星期（Vixie OR）",
    },
    parsedFields: "展开字段",
    executions: "后续执行时刻",
    execution: "执行时刻 {index}",
    isoInstant: "ISO 绝对时刻",
    localTime: "当地时间",
    utcOffset: "UTC offset",
    noExecutions: "未来五年内没有匹配的执行时刻。",
    exhausted: "已达到五年搜索边界，返回的结果少于请求数量。",
    emptyResult:
      "输入或生成五字段 Cron 表达式后，将在这里显示解析结果和指定时区的执行预览。",
    notice:
      "所有计算均在本地完成。仅支持五字段 Cron；不支持秒、年份、宏或 L/W/#/? 扩展。重复 DST 时刻会分别返回，不存在的当地时间会跳过。",
    copy: "复制",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
  },
  errors: {
    expressionEmptyInput: "请输入五字段 Cron 表达式。",
    expressionLimit: "Cron 表达式最多 {maximum} 个字符。",
    expressionUnsupported: "不支持 Cron 宏或 L/W/#/? 扩展。",
    expressionInvalid:
      "Cron 表达式无效；请严格输入分钟、小时、月中日期、月份和星期五个字段。",
    fieldInvalid: "{field}字段无效。",
    minuteLabel: "分钟",
    hourLabel: "小时",
    dayOfMonthLabel: "月中日期",
    monthLabel: "月份",
    dayOfWeekLabel: "星期",
    referenceInstantInvalid:
      "请输入带 Z 或显式 UTC offset 的 ISO 8601 参考时刻。",
    timeZoneInvalid: "请选择当前浏览器支持的 IANA 时区。",
    countInvalid: "预览数量必须是 {minimum}–{maximum} 的整数。",
    fallback: "无法计算 Cron 执行预览。",
  },
};

const en: CronCopyBundle = {
  ui: {
    mode: "Input mode",
    modes: {
      expression: "Full expression",
      builder: "Five-field builder",
    },
    timeZone: "IANA time zone",
    searchTimeZones: "Search IANA time zones…",
    noTimeZone: "No matching time zone.",
    count: "Preview count",
    run: "Parse and preview",
    buildRun: "Generate and preview",
    clear: "Clear",
    input: "Cron input",
    result: "Parse and execution preview",
    expression: "Cron expression",
    expressionPlaceholder: "*/15 9-17 * * MON-FRI",
    referenceInstant: "Reference instant",
    useNow: "Use current time",
    fields: {
      minute: "Minute",
      hour: "Hour",
      dayOfMonth: "Day of month",
      month: "Month",
      dayOfWeek: "Day of week",
    },
    normalized: "Normalized expression",
    dayMatching: "Day matching rule",
    dayRules: {
      any: "Every day",
      "day-of-month": "Day of month only",
      "day-of-week": "Day of week only",
      or: "Day of month or weekday (Vixie OR)",
    },
    parsedFields: "Expanded fields",
    executions: "Next executions",
    execution: "Execution {index}",
    isoInstant: "ISO instant",
    localTime: "Local time",
    utcOffset: "UTC offset",
    noExecutions: "No matching execution was found within five years.",
    exhausted:
      "The five-year search boundary was reached with fewer results than requested.",
    emptyResult:
      "Enter or build a five-field Cron expression to see its parsed fields and zoned execution preview.",
    notice:
      "All calculation stays local. Only five-field Cron is supported; seconds, years, macros, and L/W/#/? extensions are rejected. Repeated DST instants are returned separately and nonexistent local times are skipped.",
    copy: "Copy",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
  },
  errors: {
    expressionEmptyInput: "Enter a five-field Cron expression.",
    expressionLimit: "Cron expression must be at most {maximum} characters.",
    expressionUnsupported:
      "Cron macros and L/W/#/? extensions are not supported.",
    expressionInvalid:
      "Invalid Cron expression; enter exactly five fields: minute, hour, day of month, month, and day of week.",
    fieldInvalid: "{field} is invalid.",
    minuteLabel: "Minute",
    hourLabel: "Hour",
    dayOfMonthLabel: "Day of month",
    monthLabel: "Month",
    dayOfWeekLabel: "Day of week",
    referenceInstantInvalid:
      "Enter an ISO 8601 reference instant with Z or an explicit UTC offset.",
    timeZoneInvalid: "Choose an IANA time zone supported by this browser.",
    countInvalid:
      "Preview count must be an integer from {minimum} to {maximum}.",
    fallback: "Unable to calculate the Cron execution preview.",
  },
};

export const cronCopyBundle: LocalizedCopy<CronCopyBundle> = {
  zh,
  en,
};

export function cronCopyFor(locale: Locale): CronCopy {
  return localizedCopy(locale, cronCopyBundle).ui;
}

export function cronErrorCopyFor(locale: Locale): CronErrorCopy {
  return localizedCopy(locale, cronCopyBundle).errors;
}
