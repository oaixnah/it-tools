import { convertTimeZone } from "@/lib/tools/time-zone/transform";
import type {
  ConvertedTimeZoneResult,
  TimeZoneConversionResult,
} from "@/lib/tools/time-zone/types";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  CountdownDirection,
  CountdownDuration,
  CountdownRequest,
  CountdownResult,
  ResolvedCountdownResult,
} from "./types";

export const countdownMinimumReferenceEpochMilliseconds = 0;
export const countdownMaximumReferenceEpochMilliseconds = 253_402_300_799_999;

const millisecondsPerSecond = 1_000;
const millisecondsPerMinute = 60 * millisecondsPerSecond;
const millisecondsPerHour = 60 * millisecondsPerMinute;
const millisecondsPerDay = 24 * millisecondsPerHour;

function failure(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<CountdownResult> {
  return { ok: false, error: { code, message, path } };
}

function normalizeTimeZoneError(
  error: ToolError,
): ToolExecutionResult<CountdownResult> {
  const path =
    error.path === "localDateTime"
      ? "targetLocalDateTime"
      : error.path === "sourceTimeZone"
        ? "targetTimeZone"
        : (error.path ?? "request");
  return { ok: false, error: { ...error, path } };
}

function getDirection(difference: number): CountdownDirection {
  if (difference === 0) return "now";
  return difference > 0 ? "future" : "past";
}

function decomposeDuration(milliseconds: number): CountdownDuration {
  let remaining = milliseconds;
  const days = Math.floor(remaining / millisecondsPerDay);
  remaining -= days * millisecondsPerDay;
  const hours = Math.floor(remaining / millisecondsPerHour);
  remaining -= hours * millisecondsPerHour;
  const minutes = Math.floor(remaining / millisecondsPerMinute);
  remaining -= minutes * millisecondsPerMinute;
  const seconds = Math.floor(remaining / millisecondsPerSecond);
  remaining -= seconds * millisecondsPerSecond;
  return { days, hours, minutes, seconds, milliseconds: remaining };
}

function resolveCountdown(
  converted: ConvertedTimeZoneResult,
  referenceEpochMilliseconds: number,
): ResolvedCountdownResult {
  const signedDifferenceMilliseconds =
    converted.instant.epochMilliseconds - referenceEpochMilliseconds;
  const absoluteDifferenceMilliseconds = Math.abs(signedDifferenceMilliseconds);

  return {
    status: "resolved",
    direction: getDirection(signedDifferenceMilliseconds),
    reference: {
      epochMilliseconds: referenceEpochMilliseconds,
      iso8601: new Date(referenceEpochMilliseconds).toISOString(),
    },
    target: {
      instant: converted.instant,
      source: converted.source,
    },
    signedDifferenceMilliseconds,
    absoluteDifferenceMilliseconds,
    duration: decomposeDuration(absoluteDifferenceMilliseconds),
    warnings: converted.warnings,
  };
}

function mapTimeZoneResult(
  result: TimeZoneConversionResult,
  referenceEpochMilliseconds: number,
): CountdownResult {
  if (result.status === "converted") {
    return resolveCountdown(result, referenceEpochMilliseconds);
  }
  if (result.status === "ambiguous") {
    return {
      status: "ambiguous",
      targetLocalDateTime: result.sourceLocalDateTime,
      targetTimeZone: result.sourceTimeZone,
      candidates: result.candidates,
    };
  }
  return {
    status: "nonexistent",
    targetLocalDateTime: result.sourceLocalDateTime,
    targetTimeZone: result.sourceTimeZone,
  };
}

export function calculateCountdown(
  request: CountdownRequest,
): ToolExecutionResult<CountdownResult> {
  if (!request || typeof request !== "object") {
    return failure(
      "INVALID_INPUT",
      "The countdown request is invalid.",
      "request",
    );
  }

  const referenceEpochMilliseconds = request.referenceEpochMilliseconds;
  if (
    !Number.isSafeInteger(referenceEpochMilliseconds) ||
    referenceEpochMilliseconds < countdownMinimumReferenceEpochMilliseconds ||
    referenceEpochMilliseconds > countdownMaximumReferenceEpochMilliseconds
  ) {
    return failure(
      "INVALID_INPUT",
      "The reference instant must be an integer from 1970-01-01T00:00:00.000Z through 9999-12-31T23:59:59.999Z.",
      "referenceEpochMilliseconds",
    );
  }

  const converted = convertTimeZone({
    localDateTime: request.targetLocalDateTime,
    sourceTimeZone: request.targetTimeZone,
    targetTimeZones: ["UTC"],
    disambiguation: request.disambiguation,
  });
  if (!converted.ok) return normalizeTimeZoneError(converted.error);

  return {
    ok: true,
    value: mapTimeZoneResult(converted.value, referenceEpochMilliseconds),
  };
}
