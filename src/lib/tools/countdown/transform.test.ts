import { describe, expect, it } from "vitest";

import {
  calculateCountdown,
  countdownMaximumReferenceEpochMilliseconds,
  countdownMinimumReferenceEpochMilliseconds,
} from "./transform";
import type {
  CountdownRequest,
  CountdownResult,
  ResolvedCountdownResult,
} from "./types";

const defaultRequest: CountdownRequest = {
  targetLocalDateTime: "2024-01-02T03:04:05.006",
  targetTimeZone: "UTC",
  disambiguation: "reject",
  referenceEpochMilliseconds: Date.parse("2024-01-01T00:00:00.000Z"),
};

function calculate(overrides: Partial<CountdownRequest> = {}): CountdownResult {
  const result = calculateCountdown({ ...defaultRequest, ...overrides });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function resolved(
  overrides: Partial<CountdownRequest> = {},
): ResolvedCountdownResult {
  const result = calculate(overrides);
  expect(result.status).toBe("resolved");
  if (result.status !== "resolved") {
    throw new Error(`Expected a resolved result, received ${result.status}.`);
  }
  return result;
}

describe("countdown calculation", () => {
  it("calculates a future absolute duration with millisecond precision", () => {
    expect(resolved()).toEqual({
      status: "resolved",
      direction: "future",
      reference: {
        epochMilliseconds: 1_704_067_200_000,
        iso8601: "2024-01-01T00:00:00.000Z",
      },
      target: {
        instant: {
          epochMilliseconds: 1_704_164_645_006,
          iso8601: "2024-01-02T03:04:05.006Z",
        },
        source: {
          timeZone: "UTC",
          localDateTime: "2024-01-02T03:04:05.006",
          offset: "+00:00",
          offsetDateTime: "2024-01-02T03:04:05.006Z",
        },
      },
      signedDifferenceMilliseconds: 97_445_006,
      absoluteDifferenceMilliseconds: 97_445_006,
      duration: {
        days: 1,
        hours: 3,
        minutes: 4,
        seconds: 5,
        milliseconds: 6,
      },
      warnings: [],
    });
  });

  it("reports past and exact-reference targets without signed duration parts", () => {
    const target = Date.parse("2024-01-02T03:04:05.006Z");
    expect(
      resolved({ referenceEpochMilliseconds: target + 97_445_006 }),
    ).toMatchObject({
      direction: "past",
      signedDifferenceMilliseconds: -97_445_006,
      absoluteDifferenceMilliseconds: 97_445_006,
      duration: {
        days: 1,
        hours: 3,
        minutes: 4,
        seconds: 5,
        milliseconds: 6,
      },
    });
    expect(resolved({ referenceEpochMilliseconds: target })).toMatchObject({
      direction: "now",
      signedDifferenceMilliseconds: 0,
      absoluteDifferenceMilliseconds: 0,
      duration: {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        milliseconds: 0,
      },
    });
  });

  it("uses fixed 24-hour days across a spring DST transition", () => {
    const result = resolved({
      targetLocalDateTime: "2024-03-11T00:00",
      targetTimeZone: "America/New_York",
      referenceEpochMilliseconds: Date.parse("2024-03-10T05:00:00.000Z"),
    });

    expect(result.target.instant.iso8601).toBe("2024-03-11T04:00:00.000Z");
    expect(result.absoluteDifferenceMilliseconds).toBe(23 * 60 * 60 * 1_000);
    expect(result.duration).toEqual({
      days: 0,
      hours: 23,
      minutes: 0,
      seconds: 0,
      milliseconds: 0,
    });
  });

  it("returns ordered candidates when a fall-back overlap is rejected", () => {
    const result = calculate({
      targetLocalDateTime: "2024-11-03T01:30",
      targetTimeZone: "America/New_York",
    });

    expect(result.status).toBe("ambiguous");
    if (result.status !== "ambiguous") return;
    expect(result).toMatchObject({
      targetLocalDateTime: "2024-11-03T01:30:00.000",
      targetTimeZone: "America/New_York",
    });
    expect(
      result.candidates.map((candidate) => candidate.instant.iso8601),
    ).toEqual(["2024-11-03T05:30:00.000Z", "2024-11-03T06:30:00.000Z"]);
  });

  it("resolves fall-back overlaps explicitly and preserves warnings", () => {
    const earlier = resolved({
      targetLocalDateTime: "2024-11-03T01:30",
      targetTimeZone: "America/New_York",
      disambiguation: "earlier",
    });
    const later = resolved({
      targetLocalDateTime: "2024-11-03T01:30",
      targetTimeZone: "America/New_York",
      disambiguation: "later",
    });

    expect(
      later.target.instant.epochMilliseconds -
        earlier.target.instant.epochMilliseconds,
    ).toBe(3_600_000);
    expect(earlier.warnings).toEqual(["AMBIGUOUS_TIME_RESOLVED_EARLIER"]);
    expect(later.warnings).toEqual(["AMBIGUOUS_TIME_RESOLVED_LATER"]);
  });

  it("reports spring-forward targets as nonexistent", () => {
    expect(
      calculate({
        targetLocalDateTime: "2024-03-10T02:30",
        targetTimeZone: "America/New_York",
      }),
    ).toEqual({
      status: "nonexistent",
      targetLocalDateTime: "2024-03-10T02:30:00.000",
      targetTimeZone: "America/New_York",
    });
  });

  it("maps target validation errors to the countdown contract", () => {
    expect(
      calculateCountdown({
        ...defaultRequest,
        targetLocalDateTime: "2023-02-29T12:00",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "targetLocalDateTime" },
    });
    expect(
      calculateCountdown({
        ...defaultRequest,
        targetTimeZone: "Mars/Olympus",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "targetTimeZone" },
    });
    expect(
      calculateCountdown({
        ...defaultRequest,
        disambiguation: "compatible" as "reject",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "disambiguation" },
    });
  });

  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    1.5,
    countdownMinimumReferenceEpochMilliseconds - 1,
    countdownMaximumReferenceEpochMilliseconds + 1,
  ])("rejects invalid reference instant %s", (referenceEpochMilliseconds) => {
    expect(
      calculateCountdown({ ...defaultRequest, referenceEpochMilliseconds }),
    ).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        path: "referenceEpochMilliseconds",
      },
    });
  });

  it("accepts both reference and target range boundaries", () => {
    expect(
      resolved({
        targetLocalDateTime: "1970-01-01T00:00:00.000",
        referenceEpochMilliseconds: countdownMinimumReferenceEpochMilliseconds,
      }),
    ).toMatchObject({
      direction: "now",
      target: { instant: { iso8601: "1970-01-01T00:00:00.000Z" } },
    });
    expect(
      resolved({
        targetLocalDateTime: "9999-12-31T23:59:59.999",
        referenceEpochMilliseconds: countdownMaximumReferenceEpochMilliseconds,
      }),
    ).toMatchObject({
      direction: "now",
      target: { instant: { iso8601: "9999-12-31T23:59:59.999Z" } },
    });
  });
});
