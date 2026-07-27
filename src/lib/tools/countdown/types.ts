import type {
  TimeZoneCandidate,
  TimeZoneDisambiguation,
  TimeZoneInstant,
  TimeZoneWarning,
} from "@/lib/tools/time-zone/types";

export type CountdownDirection = "future" | "past" | "now";

export interface CountdownRequest {
  targetLocalDateTime: string;
  targetTimeZone: string;
  disambiguation: TimeZoneDisambiguation;
  referenceEpochMilliseconds: number;
}

export interface CountdownDuration {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
}

export interface ResolvedCountdownResult {
  status: "resolved";
  direction: CountdownDirection;
  reference: TimeZoneInstant;
  target: TimeZoneCandidate;
  signedDifferenceMilliseconds: number;
  absoluteDifferenceMilliseconds: number;
  duration: CountdownDuration;
  warnings: TimeZoneWarning[];
}

export interface AmbiguousCountdownResult {
  status: "ambiguous";
  targetLocalDateTime: string;
  targetTimeZone: string;
  candidates: TimeZoneCandidate[];
}

export interface NonexistentCountdownResult {
  status: "nonexistent";
  targetLocalDateTime: string;
  targetTimeZone: string;
}

export type CountdownResult =
  | ResolvedCountdownResult
  | AmbiguousCountdownResult
  | NonexistentCountdownResult;
