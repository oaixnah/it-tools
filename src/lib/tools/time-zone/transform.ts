import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import {
  buildZonedDateTimeValue,
  canonicalizeTimeZone,
  formatLocalDateTime,
  hasValidDateTimeParts,
  resolveZonedDateTimeInstants,
  timeZoneIdentifierCharacterLimit,
  type ZonedDateTimeParts,
} from "@/lib/tools/zoned-date-time";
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
export { timeZoneIdentifierCharacterLimit };
export const timeZoneTargetLimit = 12;

const minimumYear = 1970;
const maximumYear = 9999;

const localDateTimePattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/u;

function failure<Output = TimeZoneConversionResult>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function isSupportedInputDateTime(parts: ZonedDateTimeParts) {
  return (
    parts.year >= minimumYear &&
    parts.year <= maximumYear &&
    hasValidDateTimeParts(parts)
  );
}

function parseLocalDateTime(input: string): ZonedDateTimeParts | null {
  const match = localDateTimePattern.exec(input);
  if (!match) return null;

  const parts: ZonedDateTimeParts = {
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
  return buildZonedDateTimeValue(epochMilliseconds, timeZone);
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
    const candidates = resolveZonedDateTimeInstants(localParts, sourceTimeZone);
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
