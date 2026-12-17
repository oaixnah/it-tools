import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CalendarEventQrGeneratorCopy {
  generate: string;
  generating: string;
  sample: string;
  clear: string;
  event: string;
  title: string;
  titlePlaceholder: string;
  timing: string;
  timingMode: string;
  timed: string;
  allDay: string;
  startDateTime: string;
  endDateTime: string;
  startDate: string;
  inclusiveEndDate: string;
  timeZone: string;
  searchTimeZones: string;
  noTimeZone: string;
  details: string;
  location: string;
  description: string;
  url: string;
  appearance: string;
  errorCorrection: string;
  margin: string;
  foreground: string;
  background: string;
  privacy: string;
  dstNotice: string;
  result: string;
  empty: string;
  previewAlt: string;
  downloadSvg: string;
  downloadPng: string;
  downloaded: string;
  bytes: string;
  version: string;
  modules: string;
  emptyTitle: string;
  invalidStart: string;
  invalidEnd: string;
  invalidStartDate: string;
  invalidEndDate: string;
  invalidTimeZone: string;
  invalidUrl: string;
  invalidMargin: string;
  invalidForeground: string;
  invalidBackground: string;
  tooLarge: string;
  renderFailed: string;
}

type CalendarEventQrGeneratorCopyBundle = {
  ui: CalendarEventQrGeneratorCopy;
};

const zh: CalendarEventQrGeneratorCopyBundle = {
  ui: {
    generate: "生成日历事件二维码",
    generating: "正在生成…",
    sample: "载入示例",
    clear: "清空",
    event: "事件",
    title: "事件标题",
    titlePlaceholder: "例如 架构评审",
    timing: "时间",
    timingMode: "事件类型",
    timed: "定时事件",
    allDay: "全天事件",
    startDateTime: "开始日期时间",
    endDateTime: "结束日期时间",
    startDate: "开始日期",
    inclusiveEndDate: "结束日期（包含）",
    timeZone: "IANA 时区",
    searchTimeZones: "搜索 IANA 时区…",
    noTimeZone: "没有匹配的时区。",
    details: "可选详情",
    location: "地点",
    description: "描述",
    url: "事件 URL",
    appearance: "二维码外观",
    errorCorrection: "纠错级别",
    margin: "边距（模块）",
    foreground: "前景色",
    background: "背景色",
    privacy:
      "事件详情和二维码只在当前浏览器中处理，不会上传。执行历史和草稿默认关闭，只有你明确开启后才保存在此浏览器。",
    dstNotice:
      "定时事件使用显式 IANA 时区；不存在或重复的当地时间不会被静默调整。全天结束日期按包含式输入。",
    result: "日历事件二维码预览",
    empty: "填写事件标题和时间并生成二维码，即可预览和导出 SVG 或 PNG。",
    previewAlt: "生成的日历事件二维码预览",
    downloadSvg: "下载 SVG",
    downloadPng: "下载 PNG",
    downloaded: "已开始下载",
    bytes: "iCalendar UTF-8 字节",
    version: "QR 版本",
    modules: "模块",
    emptyTitle: "请输入事件标题。",
    invalidStart: "请输入有效且在所选时区中唯一存在的开始日期时间。",
    invalidEnd: "结束时间必须有效、在所选时区中唯一存在，并晚于开始时间。",
    invalidStartDate: "请输入有效的开始日期。",
    invalidEndDate: "结束日期必须有效且不早于开始日期。",
    invalidTimeZone: "请选择当前浏览器支持的 IANA 时区。",
    invalidUrl: "请输入绝对 HTTP(S) URL。",
    invalidMargin: "边距必须是 {minimum} 到 {maximum} 之间的整数。",
    invalidForeground: "前景色必须是六位十六进制颜色。",
    invalidBackground: "背景色必须是六位十六进制颜色，并且不能与前景色相同。",
    tooLarge: "当前 iCalendar 超过所选纠错级别的 QR 版本 40 容量。",
    renderFailed: "无法生成日历事件二维码输出。",
  },
};

const en: CalendarEventQrGeneratorCopyBundle = {
  ui: {
    generate: "Generate calendar event QR code",
    generating: "Generating…",
    sample: "Load sample",
    clear: "Clear",
    event: "Event",
    title: "Event title",
    titlePlaceholder: "For example, Architecture review",
    timing: "Timing",
    timingMode: "Event type",
    timed: "Timed event",
    allDay: "All-day event",
    startDateTime: "Start date and time",
    endDateTime: "End date and time",
    startDate: "Start date",
    inclusiveEndDate: "End date (inclusive)",
    timeZone: "IANA time zone",
    searchTimeZones: "Search IANA time zones…",
    noTimeZone: "No matching time zone.",
    details: "Optional details",
    location: "Location",
    description: "Description",
    url: "Event URL",
    appearance: "QR code appearance",
    errorCorrection: "Error correction level",
    margin: "Margin (modules)",
    foreground: "Foreground color",
    background: "Background color",
    privacy:
      "Event details and the QR code are processed only in this browser and never uploaded. History and drafts are off by default and are stored in this browser only after you explicitly enable them.",
    dstNotice:
      "Timed events use an explicit IANA time zone. Nonexistent or repeated local times are never adjusted silently. All-day end dates are inclusive.",
    result: "Calendar event QR code preview",
    empty:
      "Enter an event title and timing, then generate a QR code to preview and export SVG or PNG.",
    previewAlt: "Generated calendar event QR code preview",
    downloadSvg: "Download SVG",
    downloadPng: "Download PNG",
    downloaded: "Download started",
    bytes: "iCalendar UTF-8 bytes",
    version: "QR version",
    modules: "modules",
    emptyTitle: "Enter an event title.",
    invalidStart:
      "Enter a valid start date-time that occurs exactly once in the selected time zone.",
    invalidEnd:
      "The end date-time must be valid, occur exactly once in the selected time zone, and be later than the start.",
    invalidStartDate: "Enter a valid start date.",
    invalidEndDate:
      "The inclusive end date must be valid and not earlier than the start date.",
    invalidTimeZone: "Choose an IANA time zone supported by this browser.",
    invalidUrl: "Enter an absolute HTTP(S) URL.",
    invalidMargin: "Margin must be an integer from {minimum} to {maximum}.",
    invalidForeground: "Foreground must be a six-digit hexadecimal color.",
    invalidBackground:
      "Background must be a six-digit hexadecimal color and differ from the foreground.",
    tooLarge:
      "The iCalendar payload exceeds QR version 40 capacity for this error correction level.",
    renderFailed: "Could not generate the calendar event QR code output.",
  },
};

export const calendarEventQrGeneratorCopyBundle: LocalizedCopy<CalendarEventQrGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function calendarEventQrGeneratorCopyFor(
  locale: Locale,
): CalendarEventQrGeneratorCopy {
  return localizedCopy(locale, calendarEventQrGeneratorCopyBundle).ui;
}
