import {
  addCalendarMonthsConstrained,
  addCalendarYearsConstrained,
  calendarDateInputCharacterLimit,
  calendarDateToOrdinal,
  compareCalendarDates,
  parseCalendarDate,
  type CalendarDate,
} from "@/lib/tools/calendar-date";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  AgeCalculationRequest,
  AgeCalculationResult,
  CalendarSpan,
  DateDifferenceRequest,
  DateDifferenceResult,
} from "./types";

export { calendarDateInputCharacterLimit };

function failure<Output>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function calculateCalendarSpan(
  earlier: CalendarDate,
  later: CalendarDate,
): CalendarSpan {
  let years = later.year - earlier.year;
  let afterYears = addCalendarYearsConstrained(earlier, years);
  if (compareCalendarDates(afterYears, later) > 0) {
    years -= 1;
    afterYears = addCalendarYearsConstrained(earlier, years);
  }

  let months =
    (later.year - afterYears.year) * 12 + later.month - afterYears.month;
  let afterMonths = addCalendarMonthsConstrained(afterYears, months);
  if (compareCalendarDates(afterMonths, later) > 0) {
    months -= 1;
    afterMonths = addCalendarMonthsConstrained(afterYears, months);
  }
  if (months === 12) {
    months = 11;
    afterMonths = addCalendarMonthsConstrained(afterYears, months);
  }

  return {
    years,
    months,
    days: calendarDateToOrdinal(later) - calendarDateToOrdinal(afterMonths),
  };
}

export function calculateDateDifference(
  request: DateDifferenceRequest,
): ToolExecutionResult<DateDifferenceResult> {
  const startDate = parseCalendarDate(request?.startDate, "startDate");
  if (!startDate.ok) return startDate;
  const endDate = parseCalendarDate(request?.endDate, "endDate");
  if (!endDate.ok) return endDate;

  const signedTotalDays =
    calendarDateToOrdinal(endDate.value) -
    calendarDateToOrdinal(startDate.value);
  const direction =
    signedTotalDays === 0
      ? ("same" as const)
      : signedTotalDays > 0
        ? ("forward" as const)
        : ("reverse" as const);
  const [earlier, later] =
    signedTotalDays >= 0
      ? [startDate.value, endDate.value]
      : [endDate.value, startDate.value];

  return {
    ok: true,
    value: {
      startDate: startDate.value.value,
      endDate: endDate.value.value,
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
  const birthDate = parseCalendarDate(request?.birthDate, "birthDate");
  if (!birthDate.ok) return birthDate;
  const asOfDate = parseCalendarDate(request?.asOfDate, "asOfDate");
  if (!asOfDate.ok) return asOfDate;

  const totalDays =
    calendarDateToOrdinal(asOfDate.value) -
    calendarDateToOrdinal(birthDate.value);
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
      birthDate: birthDate.value.value,
      asOfDate: asOfDate.value.value,
      totalDays,
      age: calculateCalendarSpan(birthDate.value, asOfDate.value),
    },
  };
}
