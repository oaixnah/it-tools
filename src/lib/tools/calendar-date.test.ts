import { describe, expect, it } from "vitest";

import {
  addCalendarDays,
  calendarDateFromOrdinal,
  calendarDateMaximumOrdinal,
  calendarDateToOrdinal,
  getCalendarIsoWeekday,
  parseCalendarDate,
} from "./calendar-date";

function date(value: string) {
  const result = parseCalendarDate(value, "date");
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("strict calendar dates", () => {
  it("round-trips the complete supported ordinal range", () => {
    expect(calendarDateFromOrdinal(1)?.value).toBe("0001-01-01");
    expect(calendarDateFromOrdinal(calendarDateMaximumOrdinal)?.value).toBe(
      "9999-12-31",
    );
    expect(calendarDateToOrdinal(date("2000-02-29"))).toBe(730_179);
    expect(
      calendarDateFromOrdinal(calendarDateToOrdinal(date("2000-02-29")))?.value,
    ).toBe("2000-02-29");
  });

  it("reports ISO weekdays without relying on the host time zone", () => {
    expect(getCalendarIsoWeekday(date("0001-01-01"))).toBe(1);
    expect(getCalendarIsoWeekday(date("2026-07-27"))).toBe(1);
    expect(getCalendarIsoWeekday(date("2026-08-02"))).toBe(7);
  });

  it("moves across leap days and rejects ordinal overflow", () => {
    expect(addCalendarDays(date("2024-02-28"), 1)?.value).toBe("2024-02-29");
    expect(addCalendarDays(date("2024-02-29"), 1)?.value).toBe("2024-03-01");
    expect(addCalendarDays(date("0001-01-01"), -1)).toBeNull();
    expect(addCalendarDays(date("9999-12-31"), 1)).toBeNull();
  });

  it("keeps strict validation errors field-addressable", () => {
    expect(parseCalendarDate("", "startDate")).toEqual({
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter a calendar date.",
        path: "startDate",
      },
    });
    expect(parseCalendarDate("1900-02-29", "endDate")).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "endDate" },
    });
  });
});
