import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  unixTimeUnits,
  type UnixTimePrecision,
  type UnixTimeRequest,
  type UnixTimeResult,
  type UnixTimeSourceFormat,
  type UnixTimeUnit,
} from "./types";

export const unixTimeInputCharacterLimit = 128;

const minimumEpochMilliseconds = -8_640_000_000_000_000n;
const maximumEpochMilliseconds = 8_640_000_000_000_000n;
const millisecondsPerSecond = 1_000n;
const millisecondsPerMinute = 60_000n;

const rfc3339Pattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/u;
const httpDatePattern =
  /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), (\d{2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4}) (\d{2}):(\d{2}):(\d{2}) GMT$/u;
const unixSecondsPattern = /^([+-]?)(\d+)(?:\.(\d{1,3}))?$/u;
const unixMillisecondsPattern = /^[+-]?\d+$/u;

const monthIndexes = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
} as const;

const weekdayIndexes = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
} as const;

interface ParsedInstant {
  epochMilliseconds: bigint;
  sourceFormat: UnixTimeSourceFormat;
  sourcePrecision: UnixTimePrecision;
}

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
): ToolExecutionResult<UnixTimeResult> {
  return { ok: false, error: { code, message, path: "input" } };
}

function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

function hasValidCalendarParts(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
) {
  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month) &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59
  );
}

function utcMillisecondsFromParts(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number,
) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, millisecond);
  return BigInt(date.getTime());
}

function parseUnixInput(
  input: string,
  unit: UnixTimeUnit,
): ParsedInstant | null {
  if (!unixTimeUnits.includes(unit)) return null;

  if (unit === "milliseconds") {
    if (!unixMillisecondsPattern.test(input)) return null;
    return {
      epochMilliseconds: BigInt(input),
      sourceFormat: "unix-milliseconds",
      sourcePrecision: "milliseconds",
    };
  }

  const match = unixSecondsPattern.exec(input);
  if (!match) return null;
  const [, sign, whole = "", fraction] = match;
  let epochMilliseconds =
    BigInt(whole) * millisecondsPerSecond +
    BigInt((fraction ?? "").padEnd(3, "0") || "0");
  if (sign === "-") epochMilliseconds = -epochMilliseconds;
  return {
    epochMilliseconds,
    sourceFormat: "unix-seconds",
    sourcePrecision: fraction ? "milliseconds" : "seconds",
  };
}

function parseRfc3339(input: string): ParsedInstant | null {
  const match = rfc3339Pattern.exec(input);
  if (!match) return null;

  const [
    ,
    yearText,
    monthText,
    dayText,
    hourText,
    minuteText,
    secondText,
    fraction,
    offset = "",
  ] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  if (!hasValidCalendarParts(year, month, day, hour, minute, second)) {
    return null;
  }

  let offsetMinutes = 0;
  if (offset !== "Z") {
    if (offset === "-00:00") return null;
    const offsetHour = Number(offset.slice(1, 3));
    const offsetMinute = Number(offset.slice(4, 6));
    if (offsetHour > 23 || offsetMinute > 59) return null;
    const direction = offset.startsWith("+") ? 1 : -1;
    offsetMinutes = direction * (offsetHour * 60 + offsetMinute);
  }

  const millisecond = Number((fraction ?? "").padEnd(3, "0") || "0");
  return {
    epochMilliseconds:
      utcMillisecondsFromParts(
        year,
        month,
        day,
        hour,
        minute,
        second,
        millisecond,
      ) -
      BigInt(offsetMinutes) * millisecondsPerMinute,
    sourceFormat: "rfc3339",
    sourcePrecision: fraction ? "milliseconds" : "seconds",
  };
}

function parseHttpDate(input: string): ParsedInstant | null {
  const match = httpDatePattern.exec(input);
  if (!match) return null;
  const [
    ,
    weekday = "",
    dayText,
    monthText = "",
    yearText,
    hourText,
    minuteText,
    secondText,
  ] = match;
  const year = Number(yearText);
  const monthIndex = monthIndexes[monthText as keyof typeof monthIndexes];
  const month = monthIndex + 1;
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  if (!hasValidCalendarParts(year, month, day, hour, minute, second)) {
    return null;
  }

  const epochMilliseconds = utcMillisecondsFromParts(
    year,
    month,
    day,
    hour,
    minute,
    second,
    0,
  );
  if (
    new Date(Number(epochMilliseconds)).getUTCDay() !==
    weekdayIndexes[weekday as keyof typeof weekdayIndexes]
  ) {
    return null;
  }

  return {
    epochMilliseconds,
    sourceFormat: "http-date",
    sourcePrecision: "seconds",
  };
}

function canonicalUnixSeconds(epochMilliseconds: bigint) {
  const negative = epochMilliseconds < 0;
  const absolute = negative ? -epochMilliseconds : epochMilliseconds;
  const seconds = absolute / millisecondsPerSecond;
  const remainder = absolute % millisecondsPerSecond;
  const sign = negative ? "-" : "";
  if (remainder === 0n) return `${sign}${seconds}`;
  const fraction = remainder.toString().padStart(3, "0").replace(/0+$/u, "");
  return `${sign}${seconds}.${fraction}`;
}

function buildResult(parsed: ParsedInstant): UnixTimeResult {
  const epochMilliseconds = Number(parsed.epochMilliseconds);
  const date = new Date(epochMilliseconds);
  return {
    sourceFormat: parsed.sourceFormat,
    sourcePrecision: parsed.sourcePrecision,
    epochMilliseconds,
    unix: {
      seconds: canonicalUnixSeconds(parsed.epochMilliseconds),
      milliseconds: parsed.epochMilliseconds.toString(),
    },
    utc: {
      iso8601: date.toISOString(),
      httpDate: date.toUTCString(),
    },
    warnings:
      parsed.epochMilliseconds % millisecondsPerSecond === 0n
        ? []
        : ["HTTP_DATE_PRECISION_LOSS"],
  };
}

export function convertUnixTime(
  request: UnixTimeRequest,
): ToolExecutionResult<UnixTimeResult> {
  if (
    !request ||
    typeof request !== "object" ||
    typeof request.input !== "string"
  ) {
    return failure("INVALID_INPUT", "The time input must be a string.");
  }
  if (request.input.length > unixTimeInputCharacterLimit) {
    return failure(
      "LIMIT_EXCEEDED",
      `Time input is limited to ${unixTimeInputCharacterLimit} characters.`,
    );
  }

  const input = request.input.trim();
  if (!input) return failure("EMPTY_INPUT", "Enter a time value to convert.");

  let parsed: ParsedInstant | null = null;
  if (request.mode === "unix") {
    parsed = parseUnixInput(input, request.unit);
    if (!parsed) {
      return failure(
        "INVALID_INPUT",
        request.unit === "seconds"
          ? "Unix seconds must be an integer or have at most three fractional digits."
          : "Unix milliseconds must be an integer.",
      );
    }
  } else if (request.mode === "date-time") {
    parsed = parseRfc3339(input) ?? parseHttpDate(input);
    if (!parsed) {
      return failure(
        "INVALID_INPUT",
        "Enter a strict RFC 3339 date-time with an explicit offset or an IMF-fixdate HTTP date.",
      );
    }
  } else {
    return failure("INVALID_INPUT", "The time input mode is unsupported.");
  }

  if (
    parsed.epochMilliseconds < minimumEpochMilliseconds ||
    parsed.epochMilliseconds > maximumEpochMilliseconds
  ) {
    return failure(
      "LIMIT_EXCEEDED",
      "The time value is outside the supported JavaScript Date range.",
    );
  }

  return { ok: true, value: buildResult(parsed) };
}
