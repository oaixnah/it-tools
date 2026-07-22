export const timeZoneDisambiguations = ["reject", "earlier", "later"] as const;

export type TimeZoneDisambiguation = (typeof timeZoneDisambiguations)[number];

export interface TimeZoneConversionRequest {
  localDateTime: string;
  sourceTimeZone: string;
  targetTimeZones: readonly string[];
  disambiguation: TimeZoneDisambiguation;
}

export interface TimeZoneInstant {
  epochMilliseconds: number;
  iso8601: string;
}

export interface TimeZoneValue {
  timeZone: string;
  localDateTime: string;
  offset: string;
  offsetDateTime: string;
}

export type TimeZoneWarning =
  "AMBIGUOUS_TIME_RESOLVED_EARLIER" | "AMBIGUOUS_TIME_RESOLVED_LATER";

export interface TimeZoneCandidate {
  instant: TimeZoneInstant;
  source: TimeZoneValue;
}

export interface ConvertedTimeZoneResult {
  status: "converted";
  instant: TimeZoneInstant;
  source: TimeZoneValue;
  targets: TimeZoneValue[];
  warnings: TimeZoneWarning[];
}

export interface AmbiguousTimeZoneResult {
  status: "ambiguous";
  sourceLocalDateTime: string;
  sourceTimeZone: string;
  candidates: TimeZoneCandidate[];
}

export interface NonexistentTimeZoneResult {
  status: "nonexistent";
  sourceLocalDateTime: string;
  sourceTimeZone: string;
}

export type TimeZoneConversionResult =
  ConvertedTimeZoneResult | AmbiguousTimeZoneResult | NonexistentTimeZoneResult;
