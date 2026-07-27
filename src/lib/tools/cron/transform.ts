import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import {
  buildZonedDateTimeValue,
  canonicalizeTimeZone,
  daysInMonth,
  resolveZonedDateTimeInstants,
  timeZoneIdentifierCharacterLimit,
  zonedDateTimeParts,
} from "@/lib/tools/zoned-date-time";

import type {
  CronDayMatching,
  CronExecution,
  CronExpressionFields,
  CronFieldName,
  CronPreviewRequest,
  CronPreviewResult,
  ParsedCronExpression,
  ParsedCronField,
} from "./types";

export const maximumCronExpressionLength = 512;
export const minimumCronPreviewCount = 1;
export const maximumCronPreviewCount = 20;

interface FieldDefinition {
  name: CronFieldName;
  minimum: number;
  maximum: number;
  aliases?: Readonly<Record<string, number>>;
  sundayAlias?: boolean;
}

const monthAliases = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
} as const;

const dayAliases = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
} as const;

const fieldDefinitions: readonly FieldDefinition[] = [
  { name: "minute", minimum: 0, maximum: 59 },
  { name: "hour", minimum: 0, maximum: 23 },
  { name: "dayOfMonth", minimum: 1, maximum: 31 },
  { name: "month", minimum: 1, maximum: 12, aliases: monthAliases },
  {
    name: "dayOfWeek",
    minimum: 0,
    maximum: 7,
    aliases: dayAliases,
    sundayAlias: true,
  },
];

const explicitInstantPattern =
  /^\d{4,}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/u;

function failure<Output>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function normalizedValue(
  value: string,
  definition: FieldDefinition,
): { number: number; text: string } | null {
  const upper = value.toUpperCase();
  const alias = definition.aliases?.[upper];
  if (alias !== undefined) return { number: alias, text: upper };
  if (!/^\d+$/u.test(value)) return null;
  const number = Number(value);
  if (
    !Number.isSafeInteger(number) ||
    number < definition.minimum ||
    number > definition.maximum
  ) {
    return null;
  }
  return { number, text: String(number) };
}

function normalizeSunday(value: number, definition: FieldDefinition) {
  return definition.sundayAlias && value === 7 ? 0 : value;
}

function parseField(
  source: string,
  definition: FieldDefinition,
): ToolExecutionResult<ParsedCronField> {
  if (!source) {
    return failure(
      "EMPTY_INPUT",
      `Enter the ${definition.name} field.`,
      definition.name,
    );
  }

  const values = new Set<number>();
  const normalizedSegments: string[] = [];
  const segments = source.split(",");
  if (segments.some((segment) => segment === "")) {
    return failure(
      "INVALID_EXPRESSION",
      `The ${definition.name} field contains an empty list item.`,
      definition.name,
    );
  }

  for (const segment of segments) {
    const stepParts = segment.split("/");
    if (stepParts.length > 2) {
      return failure(
        "INVALID_EXPRESSION",
        `The ${definition.name} field contains an invalid step.`,
        definition.name,
      );
    }
    const base = stepParts[0]!;
    let step = 1;
    if (stepParts.length === 2) {
      if (!/^[1-9]\d*$/u.test(stepParts[1]!)) {
        return failure(
          "INVALID_EXPRESSION",
          `The ${definition.name} step must be a positive integer.`,
          definition.name,
        );
      }
      step = Number(stepParts[1]);
      if (!Number.isSafeInteger(step) || step > definition.maximum) {
        return failure(
          "INVALID_EXPRESSION",
          `The ${definition.name} step is outside the supported range.`,
          definition.name,
        );
      }
      if (base !== "*" && !base.includes("-")) {
        return failure(
          "INVALID_EXPRESSION",
          `The ${definition.name} step must follow * or a range.`,
          definition.name,
        );
      }
    }

    let start: number;
    let end: number;
    let normalizedBase: string;
    if (base === "*") {
      start = definition.minimum;
      end = definition.maximum;
      normalizedBase = "*";
    } else if (base.includes("-")) {
      const endpoints = base.split("-");
      if (endpoints.length !== 2) {
        return failure(
          "INVALID_EXPRESSION",
          `The ${definition.name} field contains an invalid range.`,
          definition.name,
        );
      }
      const left = normalizedValue(endpoints[0]!, definition);
      const right = normalizedValue(endpoints[1]!, definition);
      if (!left || !right || left.number > right.number) {
        return failure(
          "INVALID_EXPRESSION",
          `The ${definition.name} range is invalid or wraps its boundary.`,
          definition.name,
        );
      }
      start = left.number;
      end = right.number;
      normalizedBase = `${left.text}-${right.text}`;
    } else {
      const value = normalizedValue(base, definition);
      if (!value) {
        return failure(
          "INVALID_EXPRESSION",
          `The ${definition.name} value is unsupported or out of range.`,
          definition.name,
        );
      }
      start = value.number;
      end = value.number;
      normalizedBase = value.text;
    }

    for (let value = start; value <= end; value += step) {
      values.add(normalizeSunday(value, definition));
    }
    normalizedSegments.push(
      stepParts.length === 2 ? `${normalizedBase}/${step}` : normalizedBase,
    );
  }

  const maximumUnique = definition.sundayAlias
    ? definition.maximum
    : definition.maximum - definition.minimum + 1;
  return {
    ok: true,
    value: {
      source,
      normalized: normalizedSegments.join(","),
      values: [...values].sort((left, right) => left - right),
      wildcard: values.size === maximumUnique,
    },
  };
}

function getDayMatching(
  dayOfMonth: ParsedCronField,
  dayOfWeek: ParsedCronField,
): CronDayMatching {
  if (dayOfMonth.wildcard && dayOfWeek.wildcard) return "any";
  if (dayOfMonth.wildcard) return "day-of-week";
  if (dayOfWeek.wildcard) return "day-of-month";
  return "or";
}

export function parseCronExpression(
  expression: string,
): ToolExecutionResult<ParsedCronExpression> {
  if (typeof expression !== "string" || expression.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a Cron expression.", "expression");
  }
  if (expression.length > maximumCronExpressionLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Cron expressions cannot exceed ${maximumCronExpressionLength} characters.`,
      "expression",
    );
  }
  if (/[@LW#?]/iu.test(expression)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Cron macros and L, W, #, or ? extensions are not supported.",
      "expression",
    );
  }

  const sourceFields = expression.trim().split(/\s+/u);
  if (sourceFields.length !== fieldDefinitions.length) {
    return failure(
      "INVALID_EXPRESSION",
      "Enter exactly five Cron fields: minute hour day-of-month month day-of-week.",
      "expression",
    );
  }

  const parsedEntries: Partial<Record<CronFieldName, ParsedCronField>> = {};
  for (const [index, definition] of fieldDefinitions.entries()) {
    const parsed = parseField(sourceFields[index]!, definition);
    if (!parsed.ok) return parsed;
    parsedEntries[definition.name] = parsed.value;
  }
  const fields = parsedEntries as Record<CronFieldName, ParsedCronField>;
  const normalizedExpression = fieldDefinitions
    .map((definition) => fields[definition.name].normalized)
    .join(" ");
  return {
    ok: true,
    value: {
      expression,
      normalizedExpression,
      fields,
      dayMatching: getDayMatching(fields.dayOfMonth, fields.dayOfWeek),
    },
  };
}

export function buildCronExpression(
  fields: CronExpressionFields,
): ToolExecutionResult<ParsedCronExpression> {
  if (!fields || typeof fields !== "object") {
    return failure(
      "INVALID_INPUT",
      "The Cron expression fields are invalid.",
      "fields",
    );
  }
  for (const definition of fieldDefinitions) {
    if (typeof fields[definition.name] !== "string") {
      return failure(
        "INVALID_INPUT",
        `The ${definition.name} field must be a string.`,
        definition.name,
      );
    }
  }
  return parseCronExpression(
    fieldDefinitions.map((definition) => fields[definition.name]).join(" "),
  );
}

function dayMatches(
  parsed: ParsedCronExpression,
  month: number,
  day: number,
  dayOfWeek: number,
) {
  if (!parsed.fields.month.values.includes(month)) return false;
  const dayOfMonthMatch = parsed.fields.dayOfMonth.values.includes(day);
  const dayOfWeekMatch = parsed.fields.dayOfWeek.values.includes(dayOfWeek);
  if (parsed.dayMatching === "any") return true;
  if (parsed.dayMatching === "day-of-month") return dayOfMonthMatch;
  if (parsed.dayMatching === "day-of-week") return dayOfWeekMatch;
  return dayOfMonthMatch || dayOfWeekMatch;
}

function buildExecution(
  epochMilliseconds: number,
  timeZone: string,
): CronExecution {
  const zoned = buildZonedDateTimeValue(epochMilliseconds, timeZone);
  return {
    epochMilliseconds,
    iso8601: new Date(epochMilliseconds).toISOString(),
    localDateTime: zoned.localDateTime,
    offset: zoned.offset,
    offsetDateTime: zoned.offsetDateTime,
  };
}

function parseReferenceInstant(value: unknown) {
  if (typeof value !== "string" || !explicitInstantPattern.test(value.trim())) {
    return null;
  }
  const epochMilliseconds = Date.parse(value);
  return Number.isFinite(epochMilliseconds) ? epochMilliseconds : null;
}

export function previewCron(
  request: CronPreviewRequest,
): ToolExecutionResult<CronPreviewResult> {
  if (!request || typeof request !== "object") {
    return failure(
      "INVALID_INPUT",
      "The Cron preview request is invalid.",
      "request",
    );
  }
  const expression = parseCronExpression(request.expression);
  if (!expression.ok) return expression;
  if (typeof request.timeZone !== "string") {
    return failure(
      "INVALID_INPUT",
      "The time zone must be a string.",
      "timeZone",
    );
  }
  if (request.timeZone.length > timeZoneIdentifierCharacterLimit) {
    return failure(
      "LIMIT_EXCEEDED",
      `Time zone identifiers cannot exceed ${timeZoneIdentifierCharacterLimit} characters.`,
      "timeZone",
    );
  }
  const timeZone = canonicalizeTimeZone(request.timeZone.trim());
  if (!timeZone) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Enter a supported IANA time zone.",
      "timeZone",
    );
  }
  const referenceEpoch = parseReferenceInstant(request.referenceInstant);
  if (referenceEpoch === null) {
    return failure(
      "INVALID_INPUT",
      "Enter an ISO 8601 reference instant with Z or an explicit UTC offset.",
      "referenceInstant",
    );
  }
  if (
    !Number.isInteger(request.count) ||
    request.count < minimumCronPreviewCount ||
    request.count > maximumCronPreviewCount
  ) {
    return failure(
      "LIMIT_EXCEEDED",
      `Preview count must be an integer from ${minimumCronPreviewCount} through ${maximumCronPreviewCount}.`,
      "count",
    );
  }

  try {
    const deadline = new Date(referenceEpoch);
    deadline.setUTCFullYear(deadline.getUTCFullYear() + 5);
    const deadlineEpoch = deadline.getTime();
    const firstLocal = zonedDateTimeParts(referenceEpoch, timeZone);
    const lastLocal = zonedDateTimeParts(deadlineEpoch, timeZone);
    const cursor = new Date(0);
    cursor.setUTCFullYear(
      firstLocal.year,
      firstLocal.month - 1,
      firstLocal.day,
    );
    cursor.setUTCHours(0, 0, 0, 0);
    const lastDate = new Date(0);
    lastDate.setUTCFullYear(lastLocal.year, lastLocal.month - 1, lastLocal.day);
    lastDate.setUTCHours(0, 0, 0, 0);

    const executions: CronExecution[] = [];
    while (
      cursor.getTime() <= lastDate.getTime() &&
      executions.length < request.count
    ) {
      const year = cursor.getUTCFullYear();
      const month = cursor.getUTCMonth() + 1;
      const day = cursor.getUTCDate();
      if (
        day <= daysInMonth(year, month) &&
        dayMatches(expression.value, month, day, cursor.getUTCDay())
      ) {
        const dayCandidates: number[] = [];
        for (const hour of expression.value.fields.hour.values) {
          for (const minute of expression.value.fields.minute.values) {
            const candidates = resolveZonedDateTimeInstants(
              {
                year,
                month,
                day,
                hour,
                minute,
                second: 0,
                millisecond: 0,
              },
              timeZone,
            );
            for (const candidate of candidates) {
              if (candidate > referenceEpoch && candidate <= deadlineEpoch) {
                dayCandidates.push(candidate);
              }
            }
          }
        }
        dayCandidates.sort((left, right) => left - right);
        for (const candidate of dayCandidates) {
          executions.push(buildExecution(candidate, timeZone));
          if (executions.length === request.count) break;
        }
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    executions.sort(
      (left, right) => left.epochMilliseconds - right.epochMilliseconds,
    );
    return {
      ok: true,
      value: {
        expression: expression.value,
        timeZone,
        referenceInstant: new Date(referenceEpoch).toISOString(),
        executions: executions.slice(0, request.count),
        searchLimitReached: executions.length < request.count,
      },
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "The runtime could not calculate the Cron preview.",
      "request",
    );
  }
}
