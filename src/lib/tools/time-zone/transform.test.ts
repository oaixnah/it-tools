import { describe, expect, it } from "vitest";

import {
  convertTimeZone,
  listSupportedTimeZones,
  timeZoneIdentifierCharacterLimit,
  timeZoneInputCharacterLimit,
  timeZoneTargetLimit,
} from "./transform";
import type {
  ConvertedTimeZoneResult,
  TimeZoneConversionRequest,
  TimeZoneConversionResult,
} from "./types";

const defaultRequest: TimeZoneConversionRequest = {
  localDateTime: "2024-01-01T08:30",
  sourceTimeZone: "Asia/Shanghai",
  targetTimeZones: ["America/New_York"],
  disambiguation: "reject",
};

function convert(
  overrides: Partial<TimeZoneConversionRequest> = {},
): TimeZoneConversionResult {
  const result = convertTimeZone({ ...defaultRequest, ...overrides });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function converted(
  overrides: Partial<TimeZoneConversionRequest> = {},
): ConvertedTimeZoneResult {
  const result = convert(overrides);
  expect(result.status).toBe("converted");
  if (result.status !== "converted") {
    throw new Error(`Expected a converted result, received ${result.status}.`);
  }
  return result;
}

describe("time zone conversion", () => {
  it("converts a Shanghai wall time to New York across the date boundary", () => {
    expect(converted()).toEqual({
      status: "converted",
      instant: {
        epochMilliseconds: 1_704_069_000_000,
        iso8601: "2024-01-01T00:30:00.000Z",
      },
      source: {
        timeZone: "Asia/Shanghai",
        localDateTime: "2024-01-01T08:30:00.000",
        offset: "+08:00",
        offsetDateTime: "2024-01-01T08:30:00.000+08:00",
      },
      targets: [
        {
          timeZone: "America/New_York",
          localDateTime: "2023-12-31T19:30:00.000",
          offset: "-05:00",
          offsetDateTime: "2023-12-31T19:30:00.000-05:00",
        },
      ],
      warnings: [],
    });
  });

  it("preserves milliseconds and formats UTC with Z", () => {
    const result = converted({
      localDateTime: "2024-02-29T12:34:56.007",
      sourceTimeZone: "UTC",
      targetTimeZones: ["UTC"],
    });

    expect(result.instant.iso8601).toBe("2024-02-29T12:34:56.007Z");
    expect(result.source).toMatchObject({
      localDateTime: "2024-02-29T12:34:56.007",
      offset: "+00:00",
      offsetDateTime: "2024-02-29T12:34:56.007Z",
    });
  });

  it("supports quarter-hour offsets and deduplicates canonical targets", () => {
    const result = converted({
      localDateTime: "2024-01-01T00:00",
      sourceTimeZone: "UTC",
      targetTimeZones: ["Asia/Kathmandu", "UTC", "Etc/UTC", "UTC"],
    });

    expect(result.targets).toHaveLength(2);
    expect(result.targets[0]).toMatchObject({
      timeZone: "Asia/Katmandu",
      localDateTime: "2024-01-01T05:45:00.000",
      offset: "+05:45",
    });
    expect(result.targets[1]).toMatchObject({
      timeZone: "UTC",
      offsetDateTime: "2024-01-01T00:00:00.000Z",
    });
  });

  it("returns both New York fall-back candidates when ambiguity is rejected", () => {
    const result = convert({
      localDateTime: "2024-11-03T01:30",
      sourceTimeZone: "America/New_York",
      targetTimeZones: ["UTC"],
    });

    expect(result.status).toBe("ambiguous");
    if (result.status !== "ambiguous") return;
    expect(
      result.candidates.map((candidate) => candidate.instant.iso8601),
    ).toEqual(["2024-11-03T05:30:00.000Z", "2024-11-03T06:30:00.000Z"]);
    expect(
      result.candidates.map((candidate) => candidate.source.offset),
    ).toEqual(["-04:00", "-05:00"]);
  });

  it("resolves New York fall-back ambiguity explicitly", () => {
    const earlier = converted({
      localDateTime: "2024-11-03T01:30",
      sourceTimeZone: "America/New_York",
      targetTimeZones: ["UTC"],
      disambiguation: "earlier",
    });
    const later = converted({
      localDateTime: "2024-11-03T01:30",
      sourceTimeZone: "America/New_York",
      targetTimeZones: ["UTC"],
      disambiguation: "later",
    });

    expect(
      later.instant.epochMilliseconds - earlier.instant.epochMilliseconds,
    ).toBe(3_600_000);
    expect(earlier.warnings).toEqual(["AMBIGUOUS_TIME_RESOLVED_EARLIER"]);
    expect(later.warnings).toEqual(["AMBIGUOUS_TIME_RESOLVED_LATER"]);
  });

  it("reports New York spring-forward wall times as nonexistent", () => {
    expect(
      convert({
        localDateTime: "2024-03-10T02:30",
        sourceTimeZone: "America/New_York",
      }),
    ).toEqual({
      status: "nonexistent",
      sourceLocalDateTime: "2024-03-10T02:30:00.000",
      sourceTimeZone: "America/New_York",
    });
  });

  it("handles Lord Howe's half-hour fall-back boundary", () => {
    const result = convert({
      localDateTime: "2024-04-07T01:45",
      sourceTimeZone: "Australia/Lord_Howe",
      targetTimeZones: ["UTC"],
    });

    expect(result.status).toBe("ambiguous");
    if (result.status !== "ambiguous") return;
    expect(
      result.candidates[1]!.instant.epochMilliseconds -
        result.candidates[0]!.instant.epochMilliseconds,
    ).toBe(1_800_000);
    expect(
      result.candidates.map((candidate) => candidate.source.offset),
    ).toEqual(["+11:00", "+10:30"]);
  });

  it("recognizes Apia's skipped calendar day", () => {
    expect(
      convert({
        localDateTime: "2011-12-30T12:00",
        sourceTimeZone: "Pacific/Apia",
        targetTimeZones: ["UTC"],
      }),
    ).toMatchObject({
      status: "nonexistent",
      sourceLocalDateTime: "2011-12-30T12:00:00.000",
      sourceTimeZone: "Pacific/Apia",
    });
  });

  it("lists UTC and runtime-supported IANA time zones", () => {
    const timeZones = listSupportedTimeZones();
    expect(timeZones[0]).toBe("UTC");
    expect(timeZones).toContain("America/New_York");
    expect(new Set(timeZones).size).toBe(timeZones.length);
  });

  it.each([
    "2023-02-29T12:00",
    "2024-13-01T00:00",
    "2024-01-01T24:00",
    "2024-01-01 12:00",
    "2024-01-01T12",
    "2024-01-01T12:00:00.0001",
    "1969-12-31T23:59",
    "10000-01-01T00:00",
  ])(
    "rejects malformed or out-of-range local date-time %s",
    (localDateTime) => {
      expect(
        convertTimeZone({ ...defaultRequest, localDateTime }),
      ).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT", path: "localDateTime" },
      });
    },
  );

  it("accepts both supported year boundaries", () => {
    expect(
      converted({
        localDateTime: "1970-01-01T00:00",
        sourceTimeZone: "UTC",
        targetTimeZones: ["UTC"],
      }).instant.iso8601,
    ).toBe("1970-01-01T00:00:00.000Z");
    expect(
      converted({
        localDateTime: "9999-12-31T23:59:59.999",
        sourceTimeZone: "UTC",
        targetTimeZones: ["UTC"],
      }).instant.iso8601,
    ).toBe("9999-12-31T23:59:59.999Z");
  });

  it("rejects invalid request fields and unsupported time zones", () => {
    expect(
      convertTimeZone({ ...defaultRequest, sourceTimeZone: "Mars/Olympus" }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "sourceTimeZone" },
    });
    expect(
      convertTimeZone({ ...defaultRequest, targetTimeZones: ["Mars/Olympus"] }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "targetTimeZones[0]" },
    });
    expect(
      convertTimeZone({
        ...defaultRequest,
        disambiguation: "compatible" as "reject",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "disambiguation" },
    });
    expect(
      convertTimeZone({
        ...defaultRequest,
        targetTimeZones: "UTC" as unknown as string[],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "targetTimeZones" },
    });
  });

  it("enforces empty and size limits before conversion", () => {
    expect(
      convertTimeZone({ ...defaultRequest, localDateTime: "  " }),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "localDateTime" },
    });
    expect(
      convertTimeZone({ ...defaultRequest, targetTimeZones: [] }),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "targetTimeZones" },
    });
    expect(
      convertTimeZone({
        ...defaultRequest,
        localDateTime: "1".repeat(timeZoneInputCharacterLimit + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "localDateTime" },
    });
    expect(
      convertTimeZone({
        ...defaultRequest,
        sourceTimeZone: "x".repeat(timeZoneIdentifierCharacterLimit + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "sourceTimeZone" },
    });
    expect(
      convertTimeZone({
        ...defaultRequest,
        targetTimeZones: ["x".repeat(timeZoneIdentifierCharacterLimit + 1)],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "targetTimeZones[0]" },
    });
    expect(
      convertTimeZone({
        ...defaultRequest,
        targetTimeZones: Array.from(
          { length: timeZoneTargetLimit + 1 },
          () => "UTC",
        ),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "targetTimeZones" },
    });
  });
});
