import {
  addCalendarDays,
  compareCalendarDates,
  parseCalendarDate,
  type CalendarDate,
} from "@/lib/tools/calendar-date";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import {
  canonicalizeTimeZone,
  hasValidDateTimeParts,
  resolveZonedDateTimeInstants,
  timeZoneIdentifierCharacterLimit,
  type ZonedDateTimeParts,
} from "@/lib/tools/zoned-date-time";

import type {
  AllDayCalendarEvent,
  CalendarEventQrGenerationInput,
  CalendarEventQrGenerationResult,
  TimedCalendarEvent,
} from "./calendar-event-types";
import { generateQrCode } from "./transform";
import type { QrCodeRenderer } from "./types";

const maximumContentLineBytes = 75;
const localDateTimePattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/u;
const minimumTimedEventYear = 1970;
const maximumTimedEventYear = 9999;

interface ResolvedTimedValue {
  canonical: string;
  compact: string;
  epochMilliseconds: number;
}

interface ValidatedTiming {
  timing: TimedCalendarEvent | AllDayCalendarEvent;
  start?: ResolvedTimedValue;
  end?: ResolvedTimedValue;
  startDate?: CalendarDate;
  exclusiveEndDate?: CalendarDate;
}

function failure<Output = never>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function normalizeText(value: string) {
  return value.trim().replace(/\r\n?|\n/gu, "\n");
}

function hasForbiddenControl(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0)!;
    return (
      codePoint <= 0x08 ||
      codePoint === 0x0b ||
      codePoint === 0x0c ||
      (codePoint >= 0x0e && codePoint <= 0x1f) ||
      codePoint === 0x7f
    );
  });
}

export function escapeIcalendarText(value: string) {
  return normalizeText(value)
    .replace(/\\/gu, "\\\\")
    .replace(/\n/gu, "\\n")
    .replace(/;/gu, "\\;")
    .replace(/,/gu, "\\,");
}

function utf8ByteLength(value: string) {
  return new TextEncoder().encode(value).byteLength;
}

export function foldIcalendarLine(line: string) {
  if (utf8ByteLength(line) <= maximumContentLineBytes) return line;

  const chunks: string[] = [];
  let chunk = "";
  let limit = maximumContentLineBytes;
  for (const character of line) {
    if (chunk && utf8ByteLength(chunk + character) > limit) {
      chunks.push(chunk);
      chunk = character;
      limit = maximumContentLineBytes - 1;
    } else {
      chunk += character;
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks.join("\r\n ");
}

function parseLocalDateTime(
  value: string,
  path: string,
): ToolExecutionResult<{
  canonical: string;
  compact: string;
  parts: ZonedDateTimeParts;
}> {
  const match = localDateTimePattern.exec(value);
  if (!match) {
    return failure(
      "INVALID_INPUT",
      "Enter a local date-time using YYYY-MM-DDTHH:mm[:ss].",
      path,
    );
  }
  const parts: ZonedDateTimeParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] ?? "0"),
    millisecond: 0,
  };
  if (
    parts.year < minimumTimedEventYear ||
    parts.year > maximumTimedEventYear ||
    !hasValidDateTimeParts(parts)
  ) {
    return failure(
      "INVALID_INPUT",
      `Enter a valid local date-time from ${minimumTimedEventYear} through ${maximumTimedEventYear}.`,
      path,
    );
  }
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  const time = `${match[4]}:${match[5]}:${(match[6] ?? "00").padStart(2, "0")}`;
  return {
    ok: true,
    value: {
      canonical: `${date}T${time}`,
      compact: `${match[1]}${match[2]}${match[3]}T${match[4]}${match[5]}${(
        match[6] ?? "00"
      ).padStart(2, "0")}`,
      parts,
    },
  };
}

function resolveTimedValue(
  value: unknown,
  timeZone: string,
  path: string,
): ToolExecutionResult<ResolvedTimedValue> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a local date-time.", path);
  }
  const parsed = parseLocalDateTime(value.trim(), path);
  if (!parsed.ok) return parsed;
  try {
    const candidates = resolveZonedDateTimeInstants(
      parsed.value.parts,
      timeZone,
    );
    if (candidates.length === 0) {
      return failure(
        "INVALID_INPUT",
        "The local date-time does not exist in the selected time zone.",
        path,
      );
    }
    if (candidates.length > 1) {
      return failure(
        "INVALID_INPUT",
        "The local date-time is repeated in the selected time zone.",
        path,
      );
    }
    return {
      ok: true,
      value: {
        canonical: parsed.value.canonical,
        compact: parsed.value.compact,
        epochMilliseconds: candidates[0]!,
      },
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "The runtime could not resolve the selected time zone.",
      path,
    );
  }
}

function validateTimedTiming(
  value: Partial<TimedCalendarEvent>,
): ToolExecutionResult<ValidatedTiming> {
  if (typeof value.timeZone !== "string") {
    return failure(
      "INVALID_INPUT",
      "The time zone must be text.",
      "timing.timeZone",
    );
  }
  if (value.timeZone.length > timeZoneIdentifierCharacterLimit) {
    return failure(
      "LIMIT_EXCEEDED",
      `Time zone identifiers are limited to ${timeZoneIdentifierCharacterLimit} characters.`,
      "timing.timeZone",
    );
  }
  const timeZone = canonicalizeTimeZone(value.timeZone.trim());
  if (!timeZone) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a supported IANA time zone.",
      "timing.timeZone",
    );
  }
  const start = resolveTimedValue(
    value.startLocalDateTime,
    timeZone,
    "timing.startLocalDateTime",
  );
  if (!start.ok) return start;
  const end = resolveTimedValue(
    value.endLocalDateTime,
    timeZone,
    "timing.endLocalDateTime",
  );
  if (!end.ok) return end;
  if (end.value.epochMilliseconds <= start.value.epochMilliseconds) {
    return failure(
      "INVALID_INPUT",
      "The end date-time must be later than the start date-time.",
      "timing.endLocalDateTime",
    );
  }
  return {
    ok: true,
    value: {
      timing: {
        kind: "timed",
        startLocalDateTime: start.value.canonical,
        endLocalDateTime: end.value.canonical,
        timeZone,
      },
      start: start.value,
      end: end.value,
    },
  };
}

function validateAllDayTiming(
  value: Partial<AllDayCalendarEvent>,
): ToolExecutionResult<ValidatedTiming> {
  const start = parseCalendarDate(value.startDate, "timing.startDate");
  if (!start.ok) return start;
  const end = parseCalendarDate(value.endDate, "timing.endDate");
  if (!end.ok) return end;
  if (compareCalendarDates(end.value, start.value) < 0) {
    return failure(
      "INVALID_INPUT",
      "The inclusive end date must not be earlier than the start date.",
      "timing.endDate",
    );
  }
  const exclusiveEndDate = addCalendarDays(end.value, 1);
  if (!exclusiveEndDate) {
    return failure(
      "LIMIT_EXCEEDED",
      "The inclusive end date cannot be converted to an exclusive iCalendar end date.",
      "timing.endDate",
    );
  }
  return {
    ok: true,
    value: {
      timing: {
        kind: "all-day",
        startDate: start.value.value,
        endDate: end.value.value,
      },
      startDate: start.value,
      exclusiveEndDate,
    },
  };
}

function validateTiming(value: unknown): ToolExecutionResult<ValidatedTiming> {
  if (!value || typeof value !== "object") {
    return failure(
      "INVALID_INPUT",
      "Choose timed or all-day event timing.",
      "timing",
    );
  }
  const timing = value as { kind?: unknown };
  if (timing.kind === "timed") {
    return validateTimedTiming(value as Partial<TimedCalendarEvent>);
  }
  if (timing.kind === "all-day") {
    return validateAllDayTiming(value as Partial<AllDayCalendarEvent>);
  }
  return failure(
    "UNSUPPORTED_VALUE",
    "Choose timed or all-day event timing.",
    "timing.kind",
  );
}

function validateInput(
  input: CalendarEventQrGenerationInput,
): ToolExecutionResult<{
  input: CalendarEventQrGenerationInput;
  timing: ValidatedTiming;
}> {
  if (!input || typeof input !== "object") {
    return failure("INVALID_INPUT", "The calendar event is invalid.", "input");
  }
  if (input.version !== 1) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Only calendar event QR input version 1 is supported.",
      "version",
    );
  }
  for (const [path, value] of [
    ["title", input.title],
    ["location", input.location],
    ["description", input.description],
    ["url", input.url],
  ] as const) {
    if (typeof value !== "string") {
      return failure("INVALID_INPUT", "Event fields must be text.", path);
    }
    if (hasForbiddenControl(value)) {
      return failure(
        "INVALID_INPUT",
        "Event text must not contain control characters.",
        path,
      );
    }
  }
  if (input.title.trim() === "") {
    return failure("EMPTY_INPUT", "Enter an event title.", "title");
  }
  if (input.url.trim()) {
    try {
      const parsed = new URL(input.url.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("Unsupported protocol");
      }
    } catch {
      return failure("INVALID_INPUT", "Enter an absolute HTTP(S) URL.", "url");
    }
  }
  const timing = validateTiming(input.timing);
  if (!timing.ok) return timing;
  return {
    ok: true,
    value: {
      input: {
        ...input,
        title: normalizeText(input.title),
        location: normalizeText(input.location),
        description: normalizeText(input.description),
        url: input.url.trim(),
        timing: timing.value.timing,
      },
      timing: timing.value,
    },
  };
}

function compactDate(value: CalendarDate) {
  return value.value.replaceAll("-", "");
}

function serializeValidatedEvent(
  input: CalendarEventQrGenerationInput,
  timing: ValidatedTiming,
) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IT Tools//Calendar Event QR Generator//EN",
    "BEGIN:VEVENT",
  ];
  if (timing.timing.kind === "all-day") {
    lines.push(
      `DTSTART;VALUE=DATE:${compactDate(timing.startDate!)}`,
      `DTEND;VALUE=DATE:${compactDate(timing.exclusiveEndDate!)}`,
    );
  } else if (timing.timing.timeZone === "UTC") {
    lines.push(
      `DTSTART:${timing.start!.compact}Z`,
      `DTEND:${timing.end!.compact}Z`,
    );
  } else {
    lines.push(
      `DTSTART;TZID=${timing.timing.timeZone}:${timing.start!.compact}`,
      `DTEND;TZID=${timing.timing.timeZone}:${timing.end!.compact}`,
    );
  }
  lines.push(`SUMMARY:${escapeIcalendarText(input.title)}`);
  if (input.location) {
    lines.push(`LOCATION:${escapeIcalendarText(input.location)}`);
  }
  if (input.description) {
    lines.push(`DESCRIPTION:${escapeIcalendarText(input.description)}`);
  }
  if (input.url) lines.push(`URL:${input.url}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.map(foldIcalendarLine).join("\r\n")}\r\n`;
}

export function serializeCalendarEvent(input: CalendarEventQrGenerationInput) {
  const validated = validateInput(input);
  if (!validated.ok) return validated;
  return {
    ok: true,
    value: serializeValidatedEvent(
      validated.value.input,
      validated.value.timing,
    ),
  } satisfies ToolExecutionResult<string>;
}

export async function generateCalendarEventQrCode(
  input: CalendarEventQrGenerationInput,
  renderer?: QrCodeRenderer,
): Promise<ToolExecutionResult<CalendarEventQrGenerationResult>> {
  const validated = validateInput(input);
  if (!validated.ok) return validated;
  const normalizedInput = validated.value.input;
  const payload = serializeValidatedEvent(
    normalizedInput,
    validated.value.timing,
  );
  const generated = await generateQrCode(
    {
      version: 1,
      text: payload,
      errorCorrectionLevel: normalizedInput.errorCorrectionLevel,
      margin: normalizedInput.margin,
      foreground: normalizedInput.foreground,
      background: normalizedInput.background,
    },
    renderer,
  );
  if (!generated.ok) {
    if (
      generated.error.code === "LIMIT_EXCEEDED" &&
      generated.error.path === "text"
    ) {
      return { ok: false, error: { ...generated.error, path: "payload" } };
    }
    return generated;
  }
  return {
    ok: true,
    value: {
      input: normalizedInput,
      payload,
      qrCode: generated.value,
    },
  };
}
