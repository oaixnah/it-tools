export const timeZoneIdentifierCharacterLimit = 128;

const offsetSamplingWindowHours = 48;
const offsetSamplingIntervalHours = 6;
const millisecondsPerHour = 3_600_000;

export interface ZonedDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}

export interface ZonedDateTimeValue {
  timeZone: string;
  localDateTime: string;
  offset: string;
  offsetDateTime: string;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

export function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function daysInMonth(year: number, month: number) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

export function hasValidDateTimeParts(parts: ZonedDateTimeParts) {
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
    parts.second <= 59 &&
    parts.millisecond >= 0 &&
    parts.millisecond <= 999
  );
}

export function epochMillisecondsFromParts(parts: ZonedDateTimeParts) {
  const date = new Date(0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  date.setUTCHours(parts.hour, parts.minute, parts.second, parts.millisecond);
  return date.getTime();
}

export function formatLocalDateTime(parts: ZonedDateTimeParts) {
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

export function canonicalizeTimeZone(timeZone: string) {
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

export function zonedDateTimeParts(
  epochMilliseconds: number,
  timeZone: string,
) {
  const values: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of getFormatter(timeZone).formatToParts(
    new Date(epochMilliseconds),
  )) {
    if (part.type !== "literal") values[part.type] = part.value;
  }

  const parts: ZonedDateTimeParts = {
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
  if (!hasValidDateTimeParts(parts)) {
    throw new Error(`Intl returned invalid date-time parts for ${timeZone}.`);
  }
  return parts;
}

function sameDateTime(left: ZonedDateTimeParts, right: ZonedDateTimeParts) {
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

export function offsetAt(epochMilliseconds: number, timeZone: string) {
  return (
    epochMillisecondsFromParts(
      zonedDateTimeParts(epochMilliseconds, timeZone),
    ) - epochMilliseconds
  );
}

export function resolveZonedDateTimeInstants(
  parts: ZonedDateTimeParts,
  timeZone: string,
) {
  const nominalEpochMilliseconds = epochMillisecondsFromParts(parts);
  const possibleOffsets = new Set<number>();
  for (
    let hour = -offsetSamplingWindowHours;
    hour <= offsetSamplingWindowHours;
    hour += offsetSamplingIntervalHours
  ) {
    possibleOffsets.add(
      offsetAt(nominalEpochMilliseconds + hour * millisecondsPerHour, timeZone),
    );
  }

  const candidates = new Set<number>();
  for (const offset of possibleOffsets) {
    const candidate = nominalEpochMilliseconds - offset;
    if (sameDateTime(zonedDateTimeParts(candidate, timeZone), parts)) {
      candidates.add(candidate);
    }
  }
  return [...candidates].sort((left, right) => left - right);
}

export function formatUtcOffset(offsetMilliseconds: number) {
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

export function buildZonedDateTimeValue(
  epochMilliseconds: number,
  timeZone: string,
): ZonedDateTimeValue {
  const parts = zonedDateTimeParts(epochMilliseconds, timeZone);
  const localDateTime = formatLocalDateTime(parts);
  const offset = formatUtcOffset(offsetAt(epochMilliseconds, timeZone));
  return {
    timeZone,
    localDateTime,
    offset,
    offsetDateTime: `${localDateTime}${offset === "+00:00" ? "Z" : offset}`,
  };
}
