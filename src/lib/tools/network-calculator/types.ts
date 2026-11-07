export type DataSizeUnitId =
  | "bit"
  | "byte"
  | "kilobyte"
  | "megabyte"
  | "gigabyte"
  | "terabyte"
  | "kibibyte"
  | "mebibyte"
  | "gibibyte"
  | "tebibyte";

export type BandwidthUnitId =
  | "bit-per-second"
  | "kilobit-per-second"
  | "megabit-per-second"
  | "gigabit-per-second"
  | "terabit-per-second";

export type DurationUnitId =
  "millisecond" | "second" | "minute" | "hour" | "day" | "week";

export interface NetworkUnitDefinition<Id extends string = string> {
  id: Id;
  symbol: string;
}

export interface NetworkUnitCatalog {
  dataSize: readonly NetworkUnitDefinition<DataSizeUnitId>[];
  bandwidth: readonly NetworkUnitDefinition<BandwidthUnitId>[];
  duration: readonly NetworkUnitDefinition<DurationUnitId>[];
}

export interface BandwidthRequest {
  mode: "bandwidth";
  dataSize: string;
  dataSizeUnit: DataSizeUnitId;
  duration: string;
  durationUnit: DurationUnitId;
  bandwidthUnit: BandwidthUnitId;
}

export interface DownloadTimeRequest {
  mode: "download-time";
  dataSize: string;
  dataSizeUnit: DataSizeUnitId;
  bandwidth: string;
  bandwidthUnit: BandwidthUnitId;
  durationUnit: DurationUnitId;
}

export interface StorageRequest {
  mode: "storage";
  bandwidth: string;
  bandwidthUnit: BandwidthUnitId;
  duration: string;
  durationUnit: DurationUnitId;
  dataSizeUnit: DataSizeUnitId;
}

export interface SlaRequest {
  mode: "sla";
  availabilityPercentage: string;
  period: string;
  periodUnit: DurationUnitId;
  durationUnit: DurationUnitId;
}

export type NetworkCalculatorRequest =
  BandwidthRequest | DownloadTimeRequest | StorageRequest | SlaRequest;

export interface BandwidthResult {
  mode: "bandwidth";
  bandwidth: string;
  bandwidthUnit: BandwidthUnitId;
}

export interface DownloadTimeResult {
  mode: "download-time";
  duration: string;
  durationUnit: DurationUnitId;
}

export interface StorageResult {
  mode: "storage";
  dataSize: string;
  dataSizeUnit: DataSizeUnitId;
}

export interface SlaResult {
  mode: "sla";
  requiredUptime: string;
  allowedDowntime: string;
  durationUnit: DurationUnitId;
}

export type NetworkCalculatorResult =
  BandwidthResult | DownloadTimeResult | StorageResult | SlaResult;
