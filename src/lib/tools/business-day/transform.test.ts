import { describe, expect, it } from "vitest";

import {
  businessDayHolidayLimit,
  businessDayShiftLimit,
  countBusinessDays,
  shiftBusinessDays,
} from "./transform";
import type {
  BusinessDayCalendar,
  BusinessDayCountRequest,
  BusinessDayShiftRequest,
} from "./types";

const standardCalendar: BusinessDayCalendar = {
  weekendDays: [6, 7],
  holidays: [],
};

function count(request: BusinessDayCountRequest) {
  const result = countBusinessDays(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function shift(request: BusinessDayShiftRequest) {
  const result = shiftBusinessDays(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("business day interval counting", () => {
  it("counts both endpoints in a standard Monday-through-Friday week", () => {
    expect(
      count({
        startDate: "2026-07-27",
        endDate: "2026-08-02",
        calendar: standardCalendar,
      }),
    ).toEqual({
      operation: "count",
      startDate: "2026-07-27",
      endDate: "2026-08-02",
      direction: "forward",
      boundary: "inclusive",
      calendarDays: 7,
      businessDays: 5,
      weekendDays: 2,
      holidayDays: 0,
    });
  });

  it("normalizes reverse ranges while preserving their direction", () => {
    expect(
      count({
        startDate: "2026-08-02",
        endDate: "2026-07-27",
        calendar: standardCalendar,
      }),
    ).toMatchObject({
      direction: "reverse",
      calendarDays: 7,
      businessDays: 5,
      weekendDays: 2,
    });
  });

  it("supports custom weekends and a seven-day working week", () => {
    expect(
      count({
        startDate: "2026-07-26",
        endDate: "2026-08-01",
        calendar: { weekendDays: [5, 6], holidays: [] },
      }),
    ).toMatchObject({
      businessDays: 5,
      weekendDays: 2,
    });
    expect(
      count({
        startDate: "2026-07-27",
        endDate: "2026-07-29",
        calendar: { weekendDays: [], holidays: ["2026-07-28"] },
      }),
    ).toMatchObject({
      calendarDays: 3,
      businessDays: 2,
      weekendDays: 0,
      holidayDays: 1,
    });
  });

  it("deduplicates holidays and classifies weekend holidays as weekends", () => {
    expect(
      count({
        startDate: "2026-07-27",
        endDate: "2026-08-02",
        calendar: {
          weekendDays: [6, 7, 6],
          holidays: ["2026-07-29", "2026-07-29", "2026-08-01"],
        },
      }),
    ).toMatchObject({
      calendarDays: 7,
      businessDays: 4,
      weekendDays: 2,
      holidayDays: 1,
    });
  });

  it("handles same-day ranges and the complete calendar range", () => {
    expect(
      count({
        startDate: "2026-08-01",
        endDate: "2026-08-01",
        calendar: standardCalendar,
      }),
    ).toMatchObject({
      direction: "same",
      calendarDays: 1,
      businessDays: 0,
      weekendDays: 1,
    });
    expect(
      count({
        startDate: "0001-01-01",
        endDate: "9999-12-31",
        calendar: standardCalendar,
      }),
    ).toMatchObject({
      calendarDays: 3_652_059,
      businessDays: 2_608_615,
      weekendDays: 1_043_444,
    });
  });
});

describe("business day shifting", () => {
  it("moves forward and backward without counting the start date", () => {
    expect(
      shift({
        startDate: "2026-07-31",
        businessDays: 1,
        calendar: standardCalendar,
      }),
    ).toEqual({
      operation: "shift",
      startDate: "2026-07-31",
      resultDate: "2026-08-03",
      direction: "forward",
      requestedBusinessDays: 1,
      calendarDaysTraversed: 3,
      skippedWeekendDays: 2,
      skippedHolidayDays: 0,
    });
    expect(
      shift({
        startDate: "2026-08-03",
        businessDays: -1,
        calendar: standardCalendar,
      }),
    ).toMatchObject({
      resultDate: "2026-07-31",
      direction: "reverse",
      calendarDaysTraversed: 3,
      skippedWeekendDays: 2,
    });
  });

  it("skips holidays after weekends and crosses leap and year boundaries", () => {
    expect(
      shift({
        startDate: "2026-07-31",
        businessDays: 1,
        calendar: {
          weekendDays: [6, 7],
          holidays: ["2026-08-03"],
        },
      }),
    ).toMatchObject({
      resultDate: "2026-08-04",
      calendarDaysTraversed: 4,
      skippedWeekendDays: 2,
      skippedHolidayDays: 1,
    });
    expect(
      shift({
        startDate: "2024-02-28",
        businessDays: 1,
        calendar: { weekendDays: [], holidays: [] },
      }).resultDate,
    ).toBe("2024-02-29");
    expect(
      shift({
        startDate: "2026-12-31",
        businessDays: 1,
        calendar: { weekendDays: [], holidays: [] },
      }).resultDate,
    ).toBe("2027-01-01");
  });

  it("returns the unchanged date for zero even when it is a weekend", () => {
    expect(
      shift({
        startDate: "2026-08-01",
        businessDays: 0,
        calendar: standardCalendar,
      }),
    ).toEqual({
      operation: "shift",
      startDate: "2026-08-01",
      resultDate: "2026-08-01",
      direction: "same",
      requestedBusinessDays: 0,
      calendarDaysTraversed: 0,
      skippedWeekendDays: 0,
      skippedHolidayDays: 0,
    });
  });
});

describe("business calendar validation", () => {
  it.each([
    ["", "startDate", "EMPTY_INPUT"],
    ["2026-02-29", "startDate", "INVALID_INPUT"],
  ])("rejects date %j", (startDate, path, code) => {
    expect(
      countBusinessDays({
        startDate,
        endDate: "2026-07-27",
        calendar: standardCalendar,
      }),
    ).toMatchObject({ ok: false, error: { code, path } });
  });

  it("rejects invalid weekend calendars", () => {
    expect(
      countBusinessDays({
        startDate: "2026-07-27",
        endDate: "2026-07-28",
        calendar: {
          weekendDays: [0 as 1],
          holidays: [],
        },
      }),
    ).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        path: "calendar.weekendDays[0]",
      },
    });
    expect(
      countBusinessDays({
        startDate: "2026-07-27",
        endDate: "2026-07-28",
        calendar: {
          weekendDays: [1, 2, 3, 4, 5, 6, 7],
          holidays: [],
        },
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "calendar.weekendDays" },
    });
  });

  it("rejects invalid and oversized holiday lists", () => {
    expect(
      countBusinessDays({
        startDate: "2026-07-27",
        endDate: "2026-07-28",
        calendar: {
          weekendDays: [6, 7],
          holidays: ["not-a-date"],
        },
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "calendar.holidays[0]" },
    });
    expect(
      countBusinessDays({
        startDate: "2026-07-27",
        endDate: "2026-07-28",
        calendar: {
          weekendDays: [6, 7],
          holidays: Array.from(
            { length: businessDayHolidayLimit + 1 },
            () => "2026-07-27",
          ),
        },
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "calendar.holidays" },
    });
  });

  it("rejects invalid, excessive, and out-of-range shifts", () => {
    expect(
      shiftBusinessDays({
        startDate: "2026-07-27",
        businessDays: 1.5,
        calendar: standardCalendar,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "businessDays" },
    });
    expect(
      shiftBusinessDays({
        startDate: "2026-07-27",
        businessDays: businessDayShiftLimit + 1,
        calendar: standardCalendar,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "businessDays" },
    });
    expect(
      shiftBusinessDays({
        startDate: "9999-12-31",
        businessDays: 1,
        calendar: { weekendDays: [], holidays: [] },
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "businessDays" },
    });
    expect(
      shiftBusinessDays({
        startDate: "0001-01-01",
        businessDays: -1,
        calendar: { weekendDays: [], holidays: [] },
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "businessDays" },
    });
  });
});
