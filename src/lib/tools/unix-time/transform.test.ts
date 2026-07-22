import { describe, expect, it } from "vitest";

import { convertUnixTime, unixTimeInputCharacterLimit } from "./transform";
import type { UnixTimeRequest } from "./types";

function convert(request: UnixTimeRequest) {
  const result = convertUnixTime(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("Unix time conversion", () => {
  it("converts the Unix epoch into canonical UTC representations", () => {
    expect(convert({ mode: "unix", input: "0", unit: "seconds" })).toEqual({
      sourceFormat: "unix-seconds",
      sourcePrecision: "seconds",
      epochMilliseconds: 0,
      unix: { seconds: "0", milliseconds: "0" },
      utc: {
        iso8601: "1970-01-01T00:00:00.000Z",
        httpDate: "Thu, 01 Jan 1970 00:00:00 GMT",
      },
      warnings: [],
    });
  });

  it("preserves millisecond precision from fractional seconds", () => {
    const result = convert({
      mode: "unix",
      input: "1704067200.123",
      unit: "seconds",
    });

    expect(result).toMatchObject({
      sourcePrecision: "milliseconds",
      epochMilliseconds: 1_704_067_200_123,
      unix: { seconds: "1704067200.123", milliseconds: "1704067200123" },
      utc: {
        iso8601: "2024-01-01T00:00:00.123Z",
        httpDate: "Mon, 01 Jan 2024 00:00:00 GMT",
      },
      warnings: ["HTTP_DATE_PRECISION_LOSS"],
    });
  });

  it("normalizes millisecond input without adding false precision", () => {
    expect(
      convert({
        mode: "unix",
        input: "+1704067200120",
        unit: "milliseconds",
      }),
    ).toMatchObject({
      sourceFormat: "unix-milliseconds",
      sourcePrecision: "milliseconds",
      unix: { seconds: "1704067200.12", milliseconds: "1704067200120" },
    });
  });

  it("handles negative fractional timestamps around the epoch", () => {
    expect(
      convert({ mode: "unix", input: "-0.001", unit: "seconds" }),
    ).toMatchObject({
      epochMilliseconds: -1,
      unix: { seconds: "-0.001", milliseconds: "-1" },
      utc: {
        iso8601: "1969-12-31T23:59:59.999Z",
        httpDate: "Wed, 31 Dec 1969 23:59:59 GMT",
      },
      warnings: ["HTTP_DATE_PRECISION_LOSS"],
    });
  });

  it.each([
    ["2024-01-01T00:00:00Z", "2024-01-01T00:00:00.000Z"],
    ["2024-01-01T08:30:00+08:00", "2024-01-01T00:30:00.000Z"],
    ["2023-12-31T19:00:00-05:00", "2024-01-01T00:00:00.000Z"],
    ["2024-02-29T12:34:56.007Z", "2024-02-29T12:34:56.007Z"],
  ])("parses strict RFC 3339 input %s", (input, iso8601) => {
    const result = convert({ mode: "date-time", input });
    expect(result.sourceFormat).toBe("rfc3339");
    expect(result.utc.iso8601).toBe(iso8601);
  });

  it("parses an IMF-fixdate only when the weekday matches", () => {
    expect(
      convert({
        mode: "date-time",
        input: "Sun, 06 Nov 1994 08:49:37 GMT",
      }),
    ).toMatchObject({
      sourceFormat: "http-date",
      sourcePrecision: "seconds",
      epochMilliseconds: 784_111_777_000,
      unix: { seconds: "784111777", milliseconds: "784111777000" },
      warnings: [],
    });
  });

  it.each([
    { mode: "unix", input: "1e3", unit: "seconds" },
    { mode: "unix", input: "1.0001", unit: "seconds" },
    { mode: "unix", input: "1000.5", unit: "milliseconds" },
    { mode: "date-time", input: "2024-01-01T00:00:00" },
    { mode: "date-time", input: "2023-02-29T00:00:00Z" },
    { mode: "date-time", input: "2024-01-01T24:00:00Z" },
    { mode: "date-time", input: "2024-01-01T00:00:60Z" },
    { mode: "date-time", input: "2024-01-01T00:00:00-00:00" },
    { mode: "date-time", input: "2024-01-01T00:00:00+24:00" },
    { mode: "date-time", input: "Mon, 06 Nov 1994 08:49:37 GMT" },
    { mode: "date-time", input: "November 6, 1994 08:49:37 GMT" },
  ] satisfies UnixTimeRequest[])(
    "rejects ambiguous or malformed input %#",
    (request) => {
      expect(convertUnixTime(request)).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT", path: "input" },
      });
    },
  );

  it("returns a dedicated empty-input error", () => {
    expect(
      convertUnixTime({ mode: "unix", input: "  ", unit: "seconds" }),
    ).toEqual({
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter a time value to convert.",
        path: "input",
      },
    });
  });

  it("rejects oversized and out-of-range input", () => {
    expect(
      convertUnixTime({
        mode: "unix",
        input: "1".repeat(unixTimeInputCharacterLimit + 1),
        unit: "seconds",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
    expect(
      convertUnixTime({
        mode: "unix",
        input: "8640000000001",
        unit: "seconds",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
  });
});
