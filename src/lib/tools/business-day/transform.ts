import {
  calendarDateMaximumOrdinal,
  calendarDateMinimumOrdinal,
  calendarDateFromOrdinal,
  calendarDateToOrdinal,
  parseCalendarDate,
} from "@/lib/tools/calendar-date";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  BusinessDayCalendar,
  BusinessDayCountRequest,
  BusinessDayCountResult,
  BusinessDayDirection,
  BusinessDayShiftRequest,
  BusinessDayShiftResult,
  IsoWeekday,
} from "./types";

export const businessDayHolidayLimit = 1_000;
export const businessDayShiftLimit =
  calendarDateMaximumOrdinal - calendarDateMinimumOrdinal;

interface NormalizedBusinessCalendar {
  weekendDays: Set<IsoWeekday>;
  holidayOrdinals: Set<number>;
}

function failure<Output>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function normalizeCalendar(
  calendar: BusinessDayCalendar | undefined,
): ToolExecutionResult<NormalizedBusinessCalendar> {
  if (!calendar || !Array.isArray(calendar.weekendDays)) {
    return failure(
      "INVALID_INPUT",
      "Provide weekend days as ISO weekdays from 1 through 7.",
      "calendar.weekendDays",
    );
  }
  if (!Array.isArray(calendar.holidays)) {
    return failure(
      "INVALID_INPUT",
      "Provide holidays as calendar dates.",
      "calendar.holidays",
    );
  }
  if (calendar.holidays.length > businessDayHolidayLimit) {
    return failure(
      "LIMIT_EXCEEDED",
      `Holiday lists cannot exceed ${businessDayHolidayLimit} entries.`,
      "calendar.holidays",
    );
  }

  const weekendDays = new Set<IsoWeekday>();
  for (let index = 0; index < calendar.weekendDays.length; index += 1) {
    const weekday = calendar.weekendDays[index];
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) {
      return failure(
        "INVALID_INPUT",
        "Weekend days must be ISO weekdays from 1 through 7.",
        `calendar.weekendDays[${index}]`,
      );
    }
    weekendDays.add(weekday);
  }
  if (weekendDays.size === 7) {
    return failure(
      "INVALID_INPUT",
      "At least one weekday must remain available as a business day.",
      "calendar.weekendDays",
    );
  }

  const holidayOrdinals = new Set<number>();
  for (let index = 0; index < calendar.holidays.length; index += 1) {
    const holiday = parseCalendarDate(
      calendar.holidays[index],
      `calendar.holidays[${index}]`,
    );
    if (!holiday.ok) return holiday;
    holidayOrdinals.add(calendarDateToOrdinal(holiday.value));
  }

  return { ok: true, value: { weekendDays, holidayOrdinals } };
}

function isoWeekdayFromOrdinal(ordinal: number) {
  return (((ordinal - 1) % 7) + 1) as IsoWeekday;
}

function getDirection(value: number): BusinessDayDirection {
  if (value === 0) return "same";
  return value > 0 ? "forward" : "reverse";
}

function countWeekendDays(
  firstOrdinal: number,
  calendarDays: number,
  weekendDays: ReadonlySet<IsoWeekday>,
) {
  const completeWeeks = Math.floor(calendarDays / 7);
  let total = completeWeeks * weekendDays.size;
  const remainingDays = calendarDays % 7;
  for (let offset = 0; offset < remainingDays; offset += 1) {
    if (weekendDays.has(isoWeekdayFromOrdinal(firstOrdinal + offset))) {
      total += 1;
    }
  }
  return total;
}

export function countBusinessDays(
  request: BusinessDayCountRequest,
): ToolExecutionResult<BusinessDayCountResult> {
  const startDate = parseCalendarDate(request?.startDate, "startDate");
  if (!startDate.ok) return startDate;
  const endDate = parseCalendarDate(request?.endDate, "endDate");
  if (!endDate.ok) return endDate;
  const calendar = normalizeCalendar(request?.calendar);
  if (!calendar.ok) return calendar;

  const startOrdinal = calendarDateToOrdinal(startDate.value);
  const endOrdinal = calendarDateToOrdinal(endDate.value);
  const signedDifference = endOrdinal - startOrdinal;
  const firstOrdinal = Math.min(startOrdinal, endOrdinal);
  const lastOrdinal = Math.max(startOrdinal, endOrdinal);
  const calendarDays = lastOrdinal - firstOrdinal + 1;
  const weekendDays = countWeekendDays(
    firstOrdinal,
    calendarDays,
    calendar.value.weekendDays,
  );
  let holidayDays = 0;
  for (const holidayOrdinal of calendar.value.holidayOrdinals) {
    if (
      holidayOrdinal >= firstOrdinal &&
      holidayOrdinal <= lastOrdinal &&
      !calendar.value.weekendDays.has(isoWeekdayFromOrdinal(holidayOrdinal))
    ) {
      holidayDays += 1;
    }
  }

  return {
    ok: true,
    value: {
      operation: "count",
      startDate: startDate.value.value,
      endDate: endDate.value.value,
      direction: getDirection(signedDifference),
      boundary: "inclusive",
      calendarDays,
      businessDays: calendarDays - weekendDays - holidayDays,
      weekendDays,
      holidayDays,
    },
  };
}

export function shiftBusinessDays(
  request: BusinessDayShiftRequest,
): ToolExecutionResult<BusinessDayShiftResult> {
  const startDate = parseCalendarDate(request?.startDate, "startDate");
  if (!startDate.ok) return startDate;
  const calendar = normalizeCalendar(request?.calendar);
  if (!calendar.ok) return calendar;
  if (!Number.isSafeInteger(request?.businessDays)) {
    return failure(
      "INVALID_INPUT",
      "Business days must be a safe integer.",
      "businessDays",
    );
  }
  if (Math.abs(request.businessDays) > businessDayShiftLimit) {
    return failure(
      "LIMIT_EXCEEDED",
      `Business day shifts cannot exceed ${businessDayShiftLimit}.`,
      "businessDays",
    );
  }

  const direction = getDirection(request.businessDays);
  const step = request.businessDays < 0 ? -1 : 1;
  let currentOrdinal = calendarDateToOrdinal(startDate.value);
  let remainingBusinessDays = Math.abs(request.businessDays);
  let calendarDaysTraversed = 0;
  let skippedWeekendDays = 0;
  let skippedHolidayDays = 0;

  while (remainingBusinessDays > 0) {
    const nextOrdinal = currentOrdinal + step;
    if (
      nextOrdinal < calendarDateMinimumOrdinal ||
      nextOrdinal > calendarDateMaximumOrdinal
    ) {
      return failure(
        "INVALID_INPUT",
        "The requested business day shift exceeds the supported calendar range.",
        "businessDays",
      );
    }

    currentOrdinal = nextOrdinal;
    calendarDaysTraversed += 1;
    if (calendar.value.weekendDays.has(isoWeekdayFromOrdinal(currentOrdinal))) {
      skippedWeekendDays += 1;
    } else if (calendar.value.holidayOrdinals.has(currentOrdinal)) {
      skippedHolidayDays += 1;
    } else {
      remainingBusinessDays -= 1;
    }
  }

  const resultDate = calendarDateFromOrdinal(currentOrdinal);
  if (!resultDate) {
    return failure(
      "INTERNAL_ERROR",
      "The business day result could not be represented.",
      "businessDays",
    );
  }

  return {
    ok: true,
    value: {
      operation: "shift",
      startDate: startDate.value.value,
      resultDate: resultDate.value,
      direction,
      requestedBusinessDays: request.businessDays,
      calendarDaysTraversed,
      skippedWeekendDays,
      skippedHolidayDays,
    },
  };
}
