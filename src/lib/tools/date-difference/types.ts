export type DateDifferenceDirection = "forward" | "reverse" | "same";

export interface CalendarSpan {
  years: number;
  months: number;
  days: number;
}

export interface DateDifferenceRequest {
  startDate: string;
  endDate: string;
}

export interface DateDifferenceResult {
  startDate: string;
  endDate: string;
  direction: DateDifferenceDirection;
  signedTotalDays: number;
  absoluteTotalDays: number;
  calendarSpan: CalendarSpan;
}

export interface AgeCalculationRequest {
  birthDate: string;
  asOfDate: string;
}

export interface AgeCalculationResult {
  birthDate: string;
  asOfDate: string;
  totalDays: number;
  age: CalendarSpan;
}
