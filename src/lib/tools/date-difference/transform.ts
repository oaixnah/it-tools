import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  AgeCalculationRequest,
  AgeCalculationResult,
  CalendarSpan,
  DateDifferenceRequest,
  DateDifferenceResult,
} from "./types";

export const calendarDateInputCharacterLimit = 10;

const calendarDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/u;

interface CalendarDate {
  year: number;
  month: number;
  day: number;
  value: string;
}

function failure<Output>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

function parseCalendarDate<Output>(
  value: unknown,
  path: string,
): CalendarDate | ToolExecutionResult<Output> {
  if (typeof value !== "string") {
    return failure(
      "INVALID_INPUT",
      "Enter a calendar date in YYYY-MM-DD format.",
      path,
    );
  }
  if (value.trim().length === 0) {
    return failure("EMPTY_INPUT", "Enter a calendar date.", path);
  }
  if (value.length > calendarDateInputCharacterLimit) {
    return failure(
      "LIMIT_EXCEEDED",
      `Calendar dates cannot exceed ${calendarDateInputCharacterLimit} characters.`,
      path,
    );
  }

  const match = calendarDatePattern.exec(value);
  if (!match) {
    return failure(
      "INVALID_INPUT",
      "Enter a calendar date in YYYY-MM-DD format.",
      path,
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    year < 1 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month)
  ) {
    return failure("INVALID_INPUT", "Enter a valid calendar date.", path);
  }
  return { year, month, day, value };
}

function isFailure<Output>(
  value: CalendarDate | ToolExecutionResult<Output>,
): value is ToolExecutionResult<Output> {
  return "ok" in value;
}

function toOrdinal(date: CalendarDate) {
  const previousYear = date.year - 1;
  let days =
    previousYear * 365 +
    Math.floor(previousYear / 4) -
    Math.floor(previousYear / 100) +
    Math.floor(previousYear / 400);
  for (let month = 1; month < date.month; month += 1) {
    days += daysInMonth(date.year, month);
  }
  return days + date.day;
}

function compareDates(left: CalendarDate, right: CalendarDate) {
  return toOrdinal(left) - toOrdinal(right);
}

function addYearsConstrained(date: CalendarDate, years: number): CalendarDate {
  const year = date.year + years;
  const day = Math.min(date.day, daysInMonth(year, date.month));
  return {
    year,
    month: date.month,
    day,
    value: formatCalendarDate(year, date.month, day),
  };
}

function addMonthsConstrained(
  date: CalendarDate,
  months: number,
): CalendarDate {
  const monthIndex = (date.year - 1) * 12 + date.month - 1 + months;
  const year = Math.floor(monthIndex / 12) + 1;
  const month = (monthIndex % 12) + 1;
  const day = Math.min(date.day, daysInMonth(year, month));
  return { year, month, day, value: formatCalendarDate(year, month, day) };
}

function formatCalendarDate(year: number, month: number, day: number) {
  return `${year.toString().padStart(4, "0")}-${month
    .toString()
    .padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
}

function calculateCalendarSpan(
  earlier: CalendarDate,
  later: CalendarDate,
): CalendarSpan {
  let years = later.year - earlier.year;
  let afterYears = addYearsConstrained(earlier, years);
  if (compareDates(afterYears, later) > 0) {
    years -= 1;
    afterYears = addYearsConstrained(earlier, years);
  }

  let months =
    (later.year - afterYears.year) * 12 + later.month - afterYears.month;
  let afterMonths = addMonthsConstrained(afterYears, months);
  if (compareDates(afterMonths, later) > 0) {
    months -= 1;
    afterMonths = addMonthsConstrained(afterYears, months);
  }

  return {
    years,
    months,
    days: toOrdinal(later) - toOrdinal(afterMonths),
  };
}

export function calculateDateDifference(
  request: DateDifferenceRequest,
): ToolExecutionResult<DateDifferenceResult> {
  const startDate = parseCalendarDate<DateDifferenceResult>(
    request?.startDate,
    "startDate",
  );
  if (isFailure(startDate)) return startDate;
  const endDate = parseCalendarDate<DateDifferenceResult>(
    request?.endDate,
    "endDate",
  );
  if (isFailure(endDate)) return endDate;

  const signedTotalDays = toOrdinal(endDate) - toOrdinal(startDate);
  const direction =
    signedTotalDays === 0
      ? ("same" as const)
      : signedTotalDays > 0
        ? ("forward" as const)
        : ("reverse" as const);
  const [earlier, later] =
    signedTotalDays >= 0 ? [startDate, endDate] : [endDate, startDate];

  return {
    ok: true,
    value: {
      startDate: startDate.value,
      endDate: endDate.value,
      direction,
      signedTotalDays,
      absoluteTotalDays: Math.abs(signedTotalDays),
      calendarSpan: calculateCalendarSpan(earlier, later),
    },
  };
}

export function calculateAge(
  request: AgeCalculationRequest,
): ToolExecutionResult<AgeCalculationResult> {
  const birthDate = parseCalendarDate<AgeCalculationResult>(
    request?.birthDate,
    "birthDate",
  );
  if (isFailure(birthDate)) return birthDate;
  const asOfDate = parseCalendarDate<AgeCalculationResult>(
    request?.asOfDate,
    "asOfDate",
  );
  if (isFailure(asOfDate)) return asOfDate;

  const totalDays = toOrdinal(asOfDate) - toOrdinal(birthDate);
  if (totalDays < 0) {
    return failure(
      "INVALID_INPUT",
      "The as-of date cannot be earlier than the birth date.",
      "asOfDate",
    );
  }

  return {
    ok: true,
    value: {
      birthDate: birthDate.value,
      asOfDate: asOfDate.value,
      totalDays,
      age: calculateCalendarSpan(birthDate, asOfDate),
    },
  };
}
