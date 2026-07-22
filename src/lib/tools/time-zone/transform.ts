import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import {
  timeZoneDisambiguations,
  type TimeZoneCandidate,
  type TimeZoneConversionRequest,
  type TimeZoneConversionResult,
  type TimeZoneInstant,
  type TimeZoneValue,
  type TimeZoneWarning,
} from "./types";

export const timeZoneInputCharacterLimit = 32;
export const timeZoneIdentifierCharacterLimit = 128;
export const timeZoneTargetLimit = 12;

const minimumYear = 1970;
const maximumYear = 9999;
const offsetSamplingWindowHours = 48;
const offsetSamplingIntervalHours = 6;
const millisecondsPerHour = 3_600_000;

const localDateTimePattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/u;

interface DateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function failure<Output = TimeZoneConversionResult>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

function hasValidCalendarParts(parts: DateTimeParts) {
  return (
    Number.isInteger(parts.year) &&
    parts.month >= 1 &&
    parts.month <= 12 &&
    parts.day >= 1 &&
    parts.day <= daysInMonth(parts.year, parts.month) &&
    parts.hour >= 0 &&
    parts.hour <= 23 &&
    parts.minute >= 0 &&
    parts.minute <= 59 &&
    parts.second >= 0 &&
    parts.second <= 59
  );
}

function isSupportedInputDateTime(parts: DateTimeParts) {
  return (
    parts.year >= minimumYear &&
    parts.year <= maximumYear &&
    hasValidCalendarParts(parts)
  );
}

function epochMillisecondsFromParts(parts: DateTimeParts) {
  const date = new Date(0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  date.setUTCHours(parts.hour, parts.minute, parts.second, parts.millisecond);
  return date.getTime();
}

function formatLocalDateTime(parts: DateTimeParts) {
  return `${parts.year.toString().padStart(4, "0")}-${parts.month
    .toString()
    .padStart(2, "0")}-${parts.day.toString().padStart(2, "0")}T${parts.hour
    .toString()
    .padStart(2, "0")}:${parts.minute
    .toString()
    .padStart(2, "0")}:${parts.second
    .toString()
    .padStart(2, "0")}.${parts.millisecond.toString().padStart(3, "0")}`;
}

function parseLocalDateTime(input: string): DateTimeParts | null {
  const match = localDateTimePattern.exec(input);
  if (!match) return null;

  const parts: DateTimeParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] ?? "0"),
    millisecond: Number((match[7] ?? "").padEnd(3, "0") || "0"),
  };
  return isSupportedInputDateTime(parts) ? parts : null;
}

function canonicalizeTimeZone(timeZone: string) {
  if (!timeZone || timeZone.length > timeZoneIdentifierCharacterLimit) {
    return null;
  }
  try {
    return new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions()
      .timeZone;
  } catch {
    return null;
  }
}

function getFormatter(timeZone: string) {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("en-CA-u-ca-iso8601-nu-latn", {
    timeZone,
    calendar: "iso8601",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
    hourCycle: "h23",
  });
  formatterCache.set(timeZone, formatter);
  return formatter;
}

function zonedParts(epochMilliseconds: number, timeZone: string) {
  const values: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of getFormatter(timeZone).formatToParts(
    new Date(epochMilliseconds),
  )) {
    if (part.type !== "literal") values[part.type] = part.value;
  }

  const parts: DateTimeParts = {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
    millisecond: Number(
      values.fractionalSecond ??
        new Date(epochMilliseconds).getUTCMilliseconds(),
    ),
  };
  if (!hasValidCalendarParts(parts)) {
    throw new Error(`Intl returned invalid date-time parts for ${timeZone}.`);
  }
  return parts;
}

function sameDateTime(left: DateTimeParts, right: DateTimeParts) {
  return (
    left.year === right.year &&
    left.month === right.month &&
    left.day === right.day &&
    left.hour === right.hour &&
    left.minute === right.minute &&
    left.second === right.second &&
    left.millisecond === right.millisecond
  );
}

function offsetAt(epochMilliseconds: number, timeZone: string) {
  return (
    epochMillisecondsFromParts(zonedParts(epochMilliseconds, timeZone)) -
    epochMilliseconds
  );
}

function resolveCandidateInstants(parts: DateTimeParts, timeZone: string) {
  const nominalEpochMilliseconds = epochMillisecondsFromParts(parts);
  const possibleOffsets = new Set<number>();
  for (
    let hour = -offsetSamplingWindowHours;
    hour <= offsetSamplingWindowHours;
    hour += offsetSamplingIntervalHours
  ) {
    const sampledInstant =
      nominalEpochMilliseconds + hour * millisecondsPerHour;
    possibleOffsets.add(offsetAt(sampledInstant, timeZone));
  }

  const candidates = new Set<number>();
  for (const offset of possibleOffsets) {
    const candidate = nominalEpochMilliseconds - offset;
    if (sameDateTime(zonedParts(candidate, timeZone), parts)) {
      candidates.add(candidate);
    }
  }
  return [...candidates].sort((left, right) => left - right);
}

function formatOffset(offsetMilliseconds: number) {
  const sign = offsetMilliseconds < 0 ? "-" : "+";
  let remainingSeconds = Math.abs(offsetMilliseconds) / 1_000;
  const hours = Math.floor(remainingSeconds / 3_600);
  remainingSeconds -= hours * 3_600;
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds - minutes * 60;
  const base = `${sign}${hours.toString().padStart(2, "0")}:${minutes
    .toString()
    .padStart(2, "0")}`;
  return seconds === 0
    ? base
    : `${base}:${seconds.toString().padStart(2, "0")}`;
}

function buildInstant(epochMilliseconds: number): TimeZoneInstant {
  return {
    epochMilliseconds,
    iso8601: new Date(epochMilliseconds).toISOString(),
  };
}

function buildTimeZoneValue(
  epochMilliseconds: number,
  timeZone: string,
): TimeZoneValue {
  const parts = zonedParts(epochMilliseconds, timeZone);
  const localDateTime = formatLocalDateTime(parts);
  const offset = formatOffset(offsetAt(epochMilliseconds, timeZone));
  return {
    timeZone,
    localDateTime,
    offset,
    offsetDateTime: `${localDateTime}${offset === "+00:00" ? "Z" : offset}`,
  };
}

function buildCandidate(
  epochMilliseconds: number,
  sourceTimeZone: string,
): TimeZoneCandidate {
  return {
    instant: buildInstant(epochMilliseconds),
    source: buildTimeZoneValue(epochMilliseconds, sourceTimeZone),
  };
}

function convertedResult(
  epochMilliseconds: number,
  sourceTimeZone: string,
  targetTimeZones: string[],
  warnings: TimeZoneWarning[],
): TimeZoneConversionResult {
  return {
    status: "converted",
    instant: buildInstant(epochMilliseconds),
    source: buildTimeZoneValue(epochMilliseconds, sourceTimeZone),
    targets: targetTimeZones.map((timeZone) =>
      buildTimeZoneValue(epochMilliseconds, timeZone),
    ),
    warnings,
  };
}

function normalizeTargetTimeZones(
  targetTimeZones: readonly string[],
): ToolExecutionResult<string[]> {
  if (targetTimeZones.length === 0) {
    return failure<string[]>(
      "EMPTY_INPUT",
      "Select at least one target time zone.",
      "targetTimeZones",
    );
  }
  if (targetTimeZones.length > timeZoneTargetLimit) {
    return failure<string[]>(
      "LIMIT_EXCEEDED",
      `Target time zones are limited to ${timeZoneTargetLimit}.`,
      "targetTimeZones",
    );
  }

  const normalized: string[] = [];
  const seen = new Set<string>();
  for (const [index, value] of targetTimeZones.entries()) {
    if (typeof value !== "string") {
      return failure<string[]>(
        "INVALID_INPUT",
        "Each target time zone must be a string.",
        `targetTimeZones[${index}]`,
      );
    }
    if (value.length > timeZoneIdentifierCharacterLimit) {
      return failure<string[]>(
        "LIMIT_EXCEEDED",
        `Time zone identifiers are limited to ${timeZoneIdentifierCharacterLimit} characters.`,
        `targetTimeZones[${index}]`,
      );
    }
    const canonical = canonicalizeTimeZone(value.trim());
    if (!canonical) {
      return failure<string[]>(
        "UNSUPPORTED_VALUE",
        `The target time zone at index ${index} is not supported.`,
        `targetTimeZones[${index}]`,
      );
    }
    if (!seen.has(canonical)) {
      seen.add(canonical);
      normalized.push(canonical);
    }
  }
  return { ok: true, value: normalized };
}

export function listSupportedTimeZones(): readonly string[] {
  const supportedValuesOf = Intl.supportedValuesOf;
  const timeZones =
    typeof supportedValuesOf === "function"
      ? supportedValuesOf.call(Intl, "timeZone")
      : [];
  const normalized = new Set<string>(["UTC"]);
  for (const timeZone of timeZones) {
    const canonical = canonicalizeTimeZone(timeZone);
    if (canonical) normalized.add(canonical);
  }
  return [...normalized];
}

export function convertTimeZone(
  request: TimeZoneConversionRequest,
): ToolExecutionResult<TimeZoneConversionResult> {
  if (!request || typeof request !== "object") {
    return failure(
      "INVALID_INPUT",
      "The time zone conversion request is invalid.",
      "request",
    );
  }
  if (typeof request.localDateTime !== "string") {
    return failure(
      "INVALID_INPUT",
      "The local date-time must be a string.",
      "localDateTime",
    );
  }
  if (request.localDateTime.length > timeZoneInputCharacterLimit) {
    return failure(
      "LIMIT_EXCEEDED",
      `Local date-time input is limited to ${timeZoneInputCharacterLimit} characters.`,
      "localDateTime",
    );
  }

  const localDateTime = request.localDateTime.trim();
  if (!localDateTime) {
    return failure(
      "EMPTY_INPUT",
      "Enter a local date-time to convert.",
      "localDateTime",
    );
  }
  const localParts = parseLocalDateTime(localDateTime);
  if (!localParts) {
    return failure(
      "INVALID_INPUT",
      `Enter a valid local date-time from ${minimumYear} through ${maximumYear} using YYYY-MM-DDTHH:mm[:ss[.SSS]].`,
      "localDateTime",
    );
  }

  if (typeof request.sourceTimeZone !== "string") {
    return failure(
      "INVALID_INPUT",
      "The source time zone must be a string.",
      "sourceTimeZone",
    );
  }
  if (request.sourceTimeZone.length > timeZoneIdentifierCharacterLimit) {
    return failure(
      "LIMIT_EXCEEDED",
      `Time zone identifiers are limited to ${timeZoneIdentifierCharacterLimit} characters.`,
      "sourceTimeZone",
    );
  }
  const sourceTimeZone = canonicalizeTimeZone(request.sourceTimeZone.trim());
  if (!sourceTimeZone) {
    return failure(
      "UNSUPPORTED_VALUE",
      "The source time zone is not supported.",
      "sourceTimeZone",
    );
  }

  if (!Array.isArray(request.targetTimeZones)) {
    return failure(
      "INVALID_INPUT",
      "Target time zones must be an array.",
      "targetTimeZones",
    );
  }
  const targetResult = normalizeTargetTimeZones(request.targetTimeZones);
  if (!targetResult.ok) return targetResult;

  if (!timeZoneDisambiguations.includes(request.disambiguation)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "The time zone disambiguation option is not supported.",
      "disambiguation",
    );
  }

  try {
    const canonicalLocalDateTime = formatLocalDateTime(localParts);
    const candidates = resolveCandidateInstants(localParts, sourceTimeZone);
    if (candidates.length === 0) {
      return {
        ok: true,
        value: {
          status: "nonexistent",
          sourceLocalDateTime: canonicalLocalDateTime,
          sourceTimeZone,
        },
      };
    }

    if (candidates.length > 1 && request.disambiguation === "reject") {
      return {
        ok: true,
        value: {
          status: "ambiguous",
          sourceLocalDateTime: canonicalLocalDateTime,
          sourceTimeZone,
          candidates: candidates.map((candidate) =>
            buildCandidate(candidate, sourceTimeZone),
          ),
        },
      };
    }

    const useLater =
      candidates.length > 1 && request.disambiguation === "later";
    const selected = useLater ? candidates.at(-1)! : candidates[0]!;
    const warnings: TimeZoneWarning[] =
      candidates.length > 1
        ? [
            useLater
              ? "AMBIGUOUS_TIME_RESOLVED_LATER"
              : "AMBIGUOUS_TIME_RESOLVED_EARLIER",
          ]
        : [];
    return {
      ok: true,
      value: convertedResult(
        selected,
        sourceTimeZone,
        targetResult.value,
        warnings,
      ),
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "The runtime could not resolve the requested time zone conversion.",
      "request",
    );
  }
}
