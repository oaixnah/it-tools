import { describe, expect, it } from "vitest";

import {
  buildCronExpression,
  maximumCronExpressionLength,
  parseCronExpression,
  previewCron,
} from "./transform";

describe("Cron expressions", () => {
  it("parses lists, ranges, steps, aliases, and Sunday 0/7", () => {
    const result = parseCronExpression(
      "00,15,30,45 09-17/2 1,15 jan-mar MON,7",
    );

    expect(result).toEqual({
      ok: true,
      value: expect.objectContaining({
        normalizedExpression: "0,15,30,45 9-17/2 1,15 JAN-MAR MON,7",
        dayMatching: "or",
        fields: expect.objectContaining({
          minute: expect.objectContaining({ values: [0, 15, 30, 45] }),
          hour: expect.objectContaining({ values: [9, 11, 13, 15, 17] }),
          month: expect.objectContaining({ values: [1, 2, 3] }),
          dayOfWeek: expect.objectContaining({ values: [0, 1] }),
        }),
      }),
    });
  });

  it("builds a five-field expression and identifies day matching semantics", () => {
    const result = buildCronExpression({
      minute: "*/15",
      hour: "*",
      dayOfMonth: "1",
      month: "*",
      dayOfWeek: "MON",
    });

    expect(result).toMatchObject({
      ok: true,
      value: {
        normalizedExpression: "*/15 * 1 * MON",
        dayMatching: "or",
      },
    });
    expect(parseCronExpression("0 0 * * MON")).toMatchObject({
      ok: true,
      value: { dayMatching: "day-of-week" },
    });
    expect(parseCronExpression("0 0 1 * *")).toMatchObject({
      ok: true,
      value: { dayMatching: "day-of-month" },
    });
    expect(parseCronExpression("0 0 * * *")).toMatchObject({
      ok: true,
      value: { dayMatching: "any" },
    });
  });

  it.each([
    ["", "EMPTY_INPUT"],
    ["0 0 * *", "INVALID_EXPRESSION"],
    ["0 0 * * * 2026", "INVALID_EXPRESSION"],
    ["@daily", "UNSUPPORTED_VALUE"],
    ["0 0 L * *", "UNSUPPORTED_VALUE"],
    ["60 0 * * *", "INVALID_EXPRESSION"],
    ["0 24 * * *", "INVALID_EXPRESSION"],
    ["0 0 0 * *", "INVALID_EXPRESSION"],
    ["0 0 * 13 *", "INVALID_EXPRESSION"],
    ["0 0 * * 8", "INVALID_EXPRESSION"],
    ["*/0 0 * * *", "INVALID_EXPRESSION"],
    ["5/2 0 * * *", "INVALID_EXPRESSION"],
    ["0 0 * DEC-JAN *", "INVALID_EXPRESSION"],
    ["0,,5 0 * * *", "INVALID_EXPRESSION"],
  ])("rejects invalid expression %j", (expression, code) => {
    expect(parseCronExpression(expression)).toMatchObject({
      ok: false,
      error: { code },
    });
  });

  it("limits expression size and validates generator fields", () => {
    expect(
      parseCronExpression("x".repeat(maximumCronExpressionLength + 1)),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "expression" },
    });
    expect(
      buildCronExpression({
        minute: "0",
        hour: "0",
        dayOfMonth: "1",
        month: "JAN",
        dayOfWeek: "NOPE",
      }),
    ).toMatchObject({
      ok: false,
      error: { path: "dayOfWeek" },
    });
  });
});

describe("Cron previews", () => {
  it("returns executions strictly after the reference instant", () => {
    const result = previewCron({
      expression: "*/15 * * * *",
      timeZone: "UTC",
      referenceInstant: "2026-01-01T00:15:00Z",
      count: 3,
    });

    expect(result).toMatchObject({
      ok: true,
      value: {
        timeZone: "UTC",
        referenceInstant: "2026-01-01T00:15:00.000Z",
        searchLimitReached: false,
        executions: [
          { iso8601: "2026-01-01T00:30:00.000Z" },
          { iso8601: "2026-01-01T00:45:00.000Z" },
          { iso8601: "2026-01-01T01:00:00.000Z" },
        ],
      },
    });
  });

  it("uses Vixie OR for restricted day fields", () => {
    const result = previewCron({
      expression: "0 0 1 * MON",
      timeZone: "UTC",
      referenceInstant: "2026-01-01T00:00:00Z",
      count: 3,
    });

    expect(
      result.ok && result.value.executions.map((item) => item.iso8601),
    ).toEqual([
      "2026-01-05T00:00:00.000Z",
      "2026-01-12T00:00:00.000Z",
      "2026-01-19T00:00:00.000Z",
    ]);
  });

  it("supports JUL and WED aliases without rejecting their L/W letters", () => {
    expect(parseCronExpression("0 0 * JUL *")).toMatchObject({
      ok: true,
      value: { fields: { month: { values: [7] } } },
    });
    expect(parseCronExpression("0 0 * * WED")).toMatchObject({
      ok: true,
      value: { fields: { dayOfWeek: { values: [3] } } },
    });
    expect(parseCronExpression("0 0 * JUL-AUG WED")).toMatchObject({
      ok: true,
      value: {
        fields: { month: { values: [7, 8] }, dayOfWeek: { values: [3] } },
      },
    });
  });

  it("uses Vixie OR when a full-range day field is not written as *", () => {
    expect(parseCronExpression("0 0 1 * 0-6")).toMatchObject({
      ok: true,
      value: { dayMatching: "or" },
    });
    expect(parseCronExpression("0 0 1-31 * MON")).toMatchObject({
      ok: true,
      value: { dayMatching: "or" },
    });

    const everyDayByWeek = previewCron({
      expression: "0 0 1 * 0-6",
      timeZone: "UTC",
      referenceInstant: "2025-12-31T00:00:00Z",
      count: 3,
    });
    expect(
      everyDayByWeek.ok &&
        everyDayByWeek.value.executions.map((item) => item.iso8601),
    ).toEqual([
      "2026-01-01T00:00:00.000Z",
      "2026-01-02T00:00:00.000Z",
      "2026-01-03T00:00:00.000Z",
    ]);

    const everyDayByMonth = previewCron({
      expression: "0 0 1-31 * MON",
      timeZone: "UTC",
      referenceInstant: "2025-12-31T00:00:00Z",
      count: 3,
    });
    expect(
      everyDayByMonth.ok &&
        everyDayByMonth.value.executions.map((item) => item.iso8601),
    ).toEqual([
      "2026-01-01T00:00:00.000Z",
      "2026-01-02T00:00:00.000Z",
      "2026-01-03T00:00:00.000Z",
    ]);
  });

  it("handles leap days and month boundaries", () => {
    const result = previewCron({
      expression: "0 0 29 FEB *",
      timeZone: "UTC",
      referenceInstant: "2027-03-01T00:00:00Z",
      count: 1,
    });

    expect(result).toMatchObject({
      ok: true,
      value: {
        executions: [{ iso8601: "2028-02-29T00:00:00.000Z" }],
      },
    });
  });

  it("skips nonexistent DST times", () => {
    const result = previewCron({
      expression: "30 2 * * *",
      timeZone: "America/New_York",
      referenceInstant: "2026-03-08T05:00:00Z",
      count: 1,
    });

    expect(result).toMatchObject({
      ok: true,
      value: {
        executions: [
          {
            iso8601: "2026-03-09T06:30:00.000Z",
            offset: "-04:00",
          },
        ],
      },
    });
  });

  it("returns both instants for repeated DST times", () => {
    const result = previewCron({
      expression: "30 1 * * *",
      timeZone: "America/New_York",
      referenceInstant: "2026-11-01T04:00:00Z",
      count: 2,
    });

    expect(
      result.ok && result.value.executions.map((item) => item.iso8601),
    ).toEqual(["2026-11-01T05:30:00.000Z", "2026-11-01T06:30:00.000Z"]);
  });

  it("keeps repeated-hour schedules in actual instant order", () => {
    const result = previewCron({
      expression: "15,45 1 * * *",
      timeZone: "America/New_York",
      referenceInstant: "2026-11-01T04:00:00Z",
      count: 4,
    });

    expect(
      result.ok && result.value.executions.map((item) => item.iso8601),
    ).toEqual([
      "2026-11-01T05:15:00.000Z",
      "2026-11-01T05:45:00.000Z",
      "2026-11-01T06:15:00.000Z",
      "2026-11-01T06:45:00.000Z",
    ]);
  });

  it("returns an exhausted success when five years contain no execution", () => {
    const result = previewCron({
      expression: "0 0 31 FEB *",
      timeZone: "UTC",
      referenceInstant: "2026-01-01T00:00:00Z",
      count: 1,
    });

    expect(result).toMatchObject({
      ok: true,
      value: { executions: [], searchLimitReached: true },
    });
  });

  it.each([
    [
      {
        expression: "* * * * *",
        timeZone: "Not/AZone",
        referenceInstant: "2026-01-01T00:00:00Z",
        count: 1,
      },
      "timeZone",
    ],
    [
      {
        expression: "* * * * *",
        timeZone: "UTC",
        referenceInstant: "2026-01-01T00:00:00",
        count: 1,
      },
      "referenceInstant",
    ],
    [
      {
        expression: "* * * * *",
        timeZone: "UTC",
        referenceInstant: "2026-01-01T00:00:00Z",
        count: 21,
      },
      "count",
    ],
  ])("validates preview request fields", (request, path) => {
    expect(previewCron(request)).toMatchObject({
      ok: false,
      error: { path },
    });
  });
});
