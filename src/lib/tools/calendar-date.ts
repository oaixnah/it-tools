import type { ToolExecutionResult } from "@/lib/tools/types";

export const calendarDateInputCharacterLimit = 10;
export const calendarDateMinimumOrdinal = 1;
export const calendarDateMaximumOrdinal = 3_652_059;

const calendarDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/u;

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
  value: string;
}

export function isCalendarLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function getCalendarDaysInMonth(year: number, month: number) {
  if (month === 2) return isCalendarLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

export function formatCalendarDate(year: number, month: number, day: number) {
  return `${year.toString().padStart(4, "0")}-${month
    .toString()
    .padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
}

export function parseCalendarDate(
  value: unknown,
  path: string,
): ToolExecutionResult<CalendarDate> {
  if (typeof value !== "string") {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Enter a calendar date in YYYY-MM-DD format.",
        path,
      },
    };
  }
  if (value.trim().length === 0) {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", message: "Enter a calendar date.", path },
    };
  }
  if (value.length > calendarDateInputCharacterLimit) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: `Calendar dates cannot exceed ${calendarDateInputCharacterLimit} characters.`,
        path,
      },
    };
  }

  const match = calendarDatePattern.exec(value);
  if (!match) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Enter a calendar date in YYYY-MM-DD format.",
        path,
      },
    };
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
    day > getCalendarDaysInMonth(year, month)
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Enter a valid calendar date.",
        path,
      },
    };
  }

  return { ok: true, value: { year, month, day, value } };
}

export function calendarDateToOrdinal(date: CalendarDate) {
  const previousYear = date.year - 1;
  let days =
    previousYear * 365 +
    Math.floor(previousYear / 4) -
    Math.floor(previousYear / 100) +
    Math.floor(previousYear / 400);
  for (let month = 1; month < date.month; month += 1) {
    days += getCalendarDaysInMonth(date.year, month);
  }
  return days + date.day;
}

export function calendarDateFromOrdinal(ordinal: number): CalendarDate | null {
  if (
    !Number.isSafeInteger(ordinal) ||
    ordinal < calendarDateMinimumOrdinal ||
    ordinal > calendarDateMaximumOrdinal
  ) {
    return null;
  }

  let minimumYear = 1;
  let maximumYear = 9999;
  while (minimumYear < maximumYear) {
    const candidateYear = Math.ceil((minimumYear + maximumYear) / 2);
    const candidateStart = calendarDateToOrdinal({
      year: candidateYear,
      month: 1,
      day: 1,
      value: "",
    });
    if (candidateStart <= ordinal) {
      minimumYear = candidateYear;
    } else {
      maximumYear = candidateYear - 1;
    }
  }

  const year = minimumYear;
  let dayOfYear =
    ordinal - calendarDateToOrdinal({ year, month: 1, day: 1, value: "" }) + 1;
  let month = 1;
  while (dayOfYear > getCalendarDaysInMonth(year, month)) {
    dayOfYear -= getCalendarDaysInMonth(year, month);
    month += 1;
  }

  return {
    year,
    month,
    day: dayOfYear,
    value: formatCalendarDate(year, month, dayOfYear),
  };
}

export function compareCalendarDates(left: CalendarDate, right: CalendarDate) {
  return calendarDateToOrdinal(left) - calendarDateToOrdinal(right);
}

export function addCalendarDays(date: CalendarDate, days: number) {
  if (!Number.isSafeInteger(days)) return null;
  return calendarDateFromOrdinal(calendarDateToOrdinal(date) + days);
}

export function addCalendarYearsConstrained(
  date: CalendarDate,
  years: number,
): CalendarDate {
  const year = date.year + years;
  const day = Math.min(date.day, getCalendarDaysInMonth(year, date.month));
  return {
    year,
    month: date.month,
    day,
    value: formatCalendarDate(year, date.month, day),
  };
}

export function addCalendarMonthsConstrained(
  date: CalendarDate,
  months: number,
): CalendarDate {
  const monthIndex = (date.year - 1) * 12 + date.month - 1 + months;
  const year = Math.floor(monthIndex / 12) + 1;
  const month = (monthIndex % 12) + 1;
  const day = Math.min(date.day, getCalendarDaysInMonth(year, month));
  return { year, month, day, value: formatCalendarDate(year, month, day) };
}

export function getCalendarIsoWeekday(date: CalendarDate) {
  return (((calendarDateToOrdinal(date) - 1) % 7) + 1) as
    1 | 2 | 3 | 4 | 5 | 6 | 7;
}
