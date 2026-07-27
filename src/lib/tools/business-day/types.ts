export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type BusinessDayDirection = "forward" | "reverse" | "same";

export interface BusinessDayCalendar {
  weekendDays: readonly IsoWeekday[];
  holidays: readonly string[];
}

export interface BusinessDayCountRequest {
  startDate: string;
  endDate: string;
  calendar: BusinessDayCalendar;
}

export interface BusinessDayCountResult {
  operation: "count";
  startDate: string;
  endDate: string;
  direction: BusinessDayDirection;
  boundary: "inclusive";
  calendarDays: number;
  businessDays: number;
  weekendDays: number;
  holidayDays: number;
}

export interface BusinessDayShiftRequest {
  startDate: string;
  businessDays: number;
  calendar: BusinessDayCalendar;
}

export interface BusinessDayShiftResult {
  operation: "shift";
  startDate: string;
  resultDate: string;
  direction: BusinessDayDirection;
  requestedBusinessDays: number;
  calendarDaysTraversed: number;
  skippedWeekendDays: number;
  skippedHolidayDays: number;
}
