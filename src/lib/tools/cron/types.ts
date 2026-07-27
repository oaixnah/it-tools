export type CronFieldName =
  "minute" | "hour" | "dayOfMonth" | "month" | "dayOfWeek";

export interface CronExpressionFields {
  minute: string;
  hour: string;
  dayOfMonth: string;
  month: string;
  dayOfWeek: string;
}

export interface ParsedCronField {
  source: string;
  normalized: string;
  values: number[];
  wildcard: boolean;
}

export type CronDayMatching = "any" | "day-of-month" | "day-of-week" | "or";

export interface ParsedCronExpression {
  expression: string;
  normalizedExpression: string;
  fields: Record<CronFieldName, ParsedCronField>;
  dayMatching: CronDayMatching;
}

export interface CronPreviewRequest {
  expression: string;
  timeZone: string;
  referenceInstant: string;
  count: number;
}

export interface CronExecution {
  epochMilliseconds: number;
  iso8601: string;
  localDateTime: string;
  offset: string;
  offsetDateTime: string;
}

export interface CronPreviewResult {
  expression: ParsedCronExpression;
  timeZone: string;
  referenceInstant: string;
  executions: CronExecution[];
  searchLimitReached: boolean;
}
