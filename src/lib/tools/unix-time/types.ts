export const unixTimeUnits = ["seconds", "milliseconds"] as const;

export type UnixTimeUnit = (typeof unixTimeUnits)[number];
export type UnixTimeSourceFormat =
  "unix-seconds" | "unix-milliseconds" | "rfc3339" | "http-date";
export type UnixTimePrecision = "seconds" | "milliseconds";
export type UnixTimeWarning = "HTTP_DATE_PRECISION_LOSS";

export type UnixTimeRequest =
  | {
      mode: "unix";
      input: string;
      unit: UnixTimeUnit;
    }
  | {
      mode: "date-time";
      input: string;
    };

export interface UnixTimeResult {
  sourceFormat: UnixTimeSourceFormat;
  sourcePrecision: UnixTimePrecision;
  epochMilliseconds: number;
  unix: {
    seconds: string;
    milliseconds: string;
  };
  utc: {
    iso8601: string;
    httpDate: string;
  };
  warnings: UnixTimeWarning[];
}
