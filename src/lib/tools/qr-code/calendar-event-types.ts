import type { QrCodeGenerationResult, QrErrorCorrectionLevel } from "./types";

export interface TimedCalendarEvent {
  kind: "timed";
  startLocalDateTime: string;
  endLocalDateTime: string;
  timeZone: string;
}

export interface AllDayCalendarEvent {
  kind: "all-day";
  startDate: string;
  endDate: string;
}

export type CalendarEventTiming = TimedCalendarEvent | AllDayCalendarEvent;

export interface CalendarEventQrGenerationInput {
  version: 1;
  title: string;
  timing: CalendarEventTiming;
  location: string;
  description: string;
  url: string;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

export interface CalendarEventQrGenerationResult {
  input: CalendarEventQrGenerationInput;
  payload: string;
  qrCode: QrCodeGenerationResult;
}
