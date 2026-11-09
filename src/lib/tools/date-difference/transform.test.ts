import { describe, expect, it } from "vitest";

import {
  calculateAge,
  calculateDateDifference,
  calendarDateInputCharacterLimit,
} from "./transform";
import type { AgeCalculationRequest, DateDifferenceRequest } from "./types";

function difference(request: DateDifferenceRequest) {
  const result = calculateDateDifference(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function age(request: AgeCalculationRequest) {
  const result = calculateAge(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("date difference", () => {
  it("returns a zero span for the same date", () => {
    expect(
      difference({ startDate: "2024-02-29", endDate: "2024-02-29" }),
    ).toEqual({
      startDate: "2024-02-29",
      endDate: "2024-02-29",
      direction: "same",
      signedTotalDays: 0,
      absoluteTotalDays: 0,
      calendarSpan: { years: 0, months: 0, days: 0 },
    });
  });

  it("reports elapsed days and a forward calendar span", () => {
    expect(
      difference({ startDate: "2023-11-15", endDate: "2025-02-20" }),
    ).toMatchObject({
      direction: "forward",
      signedTotalDays: 463,
      absoluteTotalDays: 463,
      calendarSpan: { years: 1, months: 3, days: 5 },
    });
  });

  it("keeps the calendar span non-negative for reverse input", () => {
    expect(
      difference({ startDate: "2025-02-20", endDate: "2023-11-15" }),
    ).toMatchObject({
      direction: "reverse",
      signedTotalDays: -463,
      absoluteTotalDays: 463,
      calendarSpan: { years: 1, months: 3, days: 5 },
    });
  });

  it.each([
    ["2023-01-31", "2023-02-28", { years: 0, months: 1, days: 0 }],
    ["2024-01-31", "2024-02-29", { years: 0, months: 1, days: 0 }],
    ["2024-01-31", "2024-02-28", { years: 0, months: 0, days: 28 }],
    ["2023-01-31", "2023-03-30", { years: 0, months: 1, days: 30 }],
    ["2023-01-31", "2023-03-31", { years: 0, months: 2, days: 0 }],
  ])(
    "constrains month-end span %s to %s",
    (startDate, endDate, calendarSpan) => {
      expect(difference({ startDate, endDate }).calendarSpan).toEqual(
        calendarSpan,
      );
    },
  );

  it("normalizes month overflow for a leap-day start date", () => {
    expect(
      difference({ startDate: "2000-02-29", endDate: "2004-02-28" }),
    ).toMatchObject({
      absoluteTotalDays: 1460,
      calendarSpan: { years: 3, months: 11, days: 31 },
    });
    expect(
      difference({ startDate: "2004-02-28", endDate: "2000-02-29" }),
    ).toMatchObject({
      calendarSpan: { years: 3, months: 11, days: 31 },
    });
  });

  it("handles leap years and Gregorian century rules", () => {
    expect(
      difference({ startDate: "1899-03-01", endDate: "1901-03-01" }),
    ).toMatchObject({
      absoluteTotalDays: 730,
      calendarSpan: { years: 2, months: 0, days: 0 },
    });
    expect(
      difference({ startDate: "1999-03-01", endDate: "2001-03-01" }),
    ).toMatchObject({
      absoluteTotalDays: 731,
      calendarSpan: { years: 2, months: 0, days: 0 },
    });
  });

  it("supports the complete declared date range", () => {
    expect(
      difference({ startDate: "0001-01-01", endDate: "9999-12-31" }),
    ).toMatchObject({
      direction: "forward",
      signedTotalDays: 3_652_058,
      absoluteTotalDays: 3_652_058,
      calendarSpan: { years: 9998, months: 11, days: 30 },
    });
  });
});

describe("age calculation", () => {
  it("calculates an exact birthday", () => {
    expect(
      age({ birthDate: "1990-07-27", asOfDate: "2026-07-27" }),
    ).toMatchObject({
      age: { years: 36, months: 0, days: 0 },
    });
  });

  it("calculates a partial year and total elapsed days", () => {
    expect(age({ birthDate: "2000-05-20", asOfDate: "2024-03-15" })).toEqual({
      birthDate: "2000-05-20",
      asOfDate: "2024-03-15",
      totalDays: 8_700,
      age: { years: 23, months: 9, days: 24 },
    });
  });

  it("uses February 28 as the constrained non-leap anniversary", () => {
    expect(
      age({ birthDate: "2000-02-29", asOfDate: "2001-02-28" }).age,
    ).toEqual({
      years: 1,
      months: 0,
      days: 0,
    });
    expect(
      age({ birthDate: "2000-02-29", asOfDate: "2001-02-27" }).age,
    ).toEqual({
      years: 0,
      months: 11,
      days: 29,
    });
  });

  it("normalizes month overflow for a leap-day birthday", () => {
    expect(
      age({ birthDate: "2000-02-29", asOfDate: "2004-02-28" }),
    ).toMatchObject({
      totalDays: 1460,
      age: { years: 3, months: 11, days: 31 },
    });
  });

  it("returns zero for a birth date equal to the as-of date", () => {
    expect(age({ birthDate: "2026-07-27", asOfDate: "2026-07-27" })).toEqual({
      birthDate: "2026-07-27",
      asOfDate: "2026-07-27",
      totalDays: 0,
      age: { years: 0, months: 0, days: 0 },
    });
  });

  it("rejects an as-of date before the birth date", () => {
    expect(
      calculateAge({ birthDate: "2026-07-28", asOfDate: "2026-07-27" }),
    ).toEqual({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "The as-of date cannot be earlier than the birth date.",
        path: "asOfDate",
      },
    });
  });
});

describe("calendar date validation", () => {
  it.each([
    ["2024-2-29", "startDate"],
    ["2024-02-3", "startDate"],
    ["2023-02-29", "startDate"],
    ["1900-02-29", "startDate"],
    ["2024-13-01", "startDate"],
    ["2024-04-31", "startDate"],
    ["0000-01-01", "startDate"],
    ["10000-01-01", "startDate"],
    [" 2024-01-01", "startDate"],
  ])("rejects invalid date %s", (startDate, path) => {
    expect(
      calculateDateDifference({ startDate, endDate: "2024-01-01" }),
    ).toMatchObject({
      ok: false,
      error: { code: expect.any(String), path },
    });
  });

  it("returns a dedicated empty-input error", () => {
    expect(
      calculateDateDifference({ startDate: "  ", endDate: "2024-01-01" }),
    ).toEqual({
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter a calendar date.",
        path: "startDate",
      },
    });
  });

  it("rejects non-string and oversized values", () => {
    expect(
      calculateAge({
        birthDate: 20240101 as unknown as string,
        asOfDate: "2026-07-27",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "birthDate" },
    });
    expect(
      calculateAge({
        birthDate: "2000-01-01",
        asOfDate: "1".repeat(calendarDateInputCharacterLimit + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "asOfDate" },
    });
  });
});
