import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import {
  createRational,
  divideRational,
  formatRational,
  multiplyRational,
  parseExactDecimal,
  subtractRational,
  type Rational,
} from "@/lib/tools/exact-rational";

import type {
  BandwidthResult,
  BandwidthUnitId,
  DataSizeUnitId,
  DownloadTimeResult,
  DurationUnitId,
  NetworkCalculatorRequest,
  NetworkCalculatorResult,
  NetworkUnitCatalog,
  SlaResult,
  StorageResult,
} from "./types";

export const maximumNetworkInputLength = 128;
export const maximumNetworkDecimalExponent = 1000;
export const networkResultSignificantDigits = 12;

export const networkUnitCatalog = {
  dataSize: [
    { id: "bit", symbol: "bit" },
    { id: "byte", symbol: "B" },
    { id: "kilobyte", symbol: "kB" },
    { id: "megabyte", symbol: "MB" },
    { id: "gigabyte", symbol: "GB" },
    { id: "terabyte", symbol: "TB" },
    { id: "kibibyte", symbol: "KiB" },
    { id: "mebibyte", symbol: "MiB" },
    { id: "gibibyte", symbol: "GiB" },
    { id: "tebibyte", symbol: "TiB" },
  ],
  bandwidth: [
    { id: "bit-per-second", symbol: "bit/s" },
    { id: "kilobit-per-second", symbol: "kbit/s" },
    { id: "megabit-per-second", symbol: "Mbit/s" },
    { id: "gigabit-per-second", symbol: "Gbit/s" },
    { id: "terabit-per-second", symbol: "Tbit/s" },
  ],
  duration: [
    { id: "millisecond", symbol: "ms" },
    { id: "second", symbol: "s" },
    { id: "minute", symbol: "min" },
    { id: "hour", symbol: "h" },
    { id: "day", symbol: "day" },
    { id: "week", symbol: "week" },
  ],
} as const satisfies NetworkUnitCatalog;

type UnknownRecord = Record<string, unknown>;

const dataSizeFactors: Readonly<Record<DataSizeUnitId, Rational>> = {
  bit: createRational(1n),
  byte: createRational(8n),
  kilobyte: createRational(8_000n),
  megabyte: createRational(8_000_000n),
  gigabyte: createRational(8_000_000_000n),
  terabyte: createRational(8_000_000_000_000n),
  kibibyte: createRational(8_192n),
  mebibyte: createRational(8_388_608n),
  gibibyte: createRational(8_589_934_592n),
  tebibyte: createRational(8_796_093_022_208n),
};

const bandwidthFactors: Readonly<Record<BandwidthUnitId, Rational>> = {
  "bit-per-second": createRational(1n),
  "kilobit-per-second": createRational(1_000n),
  "megabit-per-second": createRational(1_000_000n),
  "gigabit-per-second": createRational(1_000_000_000n),
  "terabit-per-second": createRational(1_000_000_000_000n),
};

const durationFactors: Readonly<Record<DurationUnitId, Rational>> = {
  millisecond: createRational(1n, 1_000n),
  second: createRational(1n),
  minute: createRational(60n),
  hour: createRational(3_600n),
  day: createRational(86_400n),
  week: createRational(604_800n),
};

function failure(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasUnit<Id extends string>(
  catalog: readonly { id: Id }[],
  value: unknown,
): value is Id {
  return (
    typeof value === "string" &&
    catalog.some((definition) => definition.id === value)
  );
}

function parseDecimal(
  value: unknown,
  path: string,
  options: { positive?: boolean; maximum?: Rational } = {},
): ToolExecutionResult<Rational> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a decimal value.", path);
  }

  const normalized = value.trim();
  if (normalized.length > maximumNetworkInputLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Values cannot exceed ${maximumNetworkInputLength} characters.`,
      path,
    );
  }

  const parsed = parseExactDecimal(normalized, maximumNetworkDecimalExponent);
  if (!parsed.ok && parsed.reason === "invalid") {
    return failure("INVALID_INPUT", "Enter a finite decimal value.", path);
  }
  if (!parsed.ok) {
    return failure(
      "LIMIT_EXCEEDED",
      `The decimal exponent must be between -${maximumNetworkDecimalExponent} and ${maximumNetworkDecimalExponent}.`,
      path,
    );
  }

  if (parsed.value.numerator < 0n) {
    return failure("INVALID_INPUT", "Enter a non-negative value.", path);
  }
  if (options.positive && parsed.value.numerator === 0n) {
    return failure("INVALID_INPUT", "Enter a value greater than zero.", path);
  }
  if (
    options.maximum &&
    parsed.value.numerator * options.maximum.denominator >
      options.maximum.numerator * parsed.value.denominator
  ) {
    return failure(
      "INVALID_INPUT",
      "Enter a value within the supported range.",
      path,
    );
  }

  return { ok: true, value: parsed.value };
}

function parseDataSizeUnit(
  value: unknown,
  path = "dataSizeUnit",
): ToolExecutionResult<DataSizeUnitId> {
  return hasUnit(networkUnitCatalog.dataSize, value)
    ? { ok: true, value }
    : failure("UNSUPPORTED_VALUE", "Choose a supported data-size unit.", path);
}

function parseBandwidthUnit(
  value: unknown,
): ToolExecutionResult<BandwidthUnitId> {
  return hasUnit(networkUnitCatalog.bandwidth, value)
    ? { ok: true, value }
    : failure(
        "UNSUPPORTED_VALUE",
        "Choose a supported bandwidth unit.",
        "bandwidthUnit",
      );
}

function parseDurationUnit(
  value: unknown,
  path = "durationUnit",
): ToolExecutionResult<DurationUnitId> {
  return hasUnit(networkUnitCatalog.duration, value)
    ? { ok: true, value }
    : failure("UNSUPPORTED_VALUE", "Choose a supported duration unit.", path);
}

function calculateBandwidth(
  request: UnknownRecord,
): ToolExecutionResult<BandwidthResult> {
  const dataSizeUnit = parseDataSizeUnit(request.dataSizeUnit);
  if (!dataSizeUnit.ok) return dataSizeUnit;
  const durationUnit = parseDurationUnit(request.durationUnit);
  if (!durationUnit.ok) return durationUnit;
  const bandwidthUnit = parseBandwidthUnit(request.bandwidthUnit);
  if (!bandwidthUnit.ok) return bandwidthUnit;
  const dataSize = parseDecimal(request.dataSize, "dataSize");
  if (!dataSize.ok) return dataSize;
  const duration = parseDecimal(request.duration, "duration", {
    positive: true,
  });
  if (!duration.ok) return duration;

  const bits = multiplyRational(
    dataSize.value,
    dataSizeFactors[dataSizeUnit.value],
  );
  const seconds = multiplyRational(
    duration.value,
    durationFactors[durationUnit.value],
  );
  const bitsPerSecond = divideRational(bits, seconds);
  const converted = divideRational(
    bitsPerSecond,
    bandwidthFactors[bandwidthUnit.value],
  );
  return {
    ok: true,
    value: {
      mode: "bandwidth",
      bandwidth: formatRational(converted, networkResultSignificantDigits),
      bandwidthUnit: bandwidthUnit.value,
    },
  };
}

function calculateDownloadTime(
  request: UnknownRecord,
): ToolExecutionResult<DownloadTimeResult> {
  const dataSizeUnit = parseDataSizeUnit(request.dataSizeUnit);
  if (!dataSizeUnit.ok) return dataSizeUnit;
  const bandwidthUnit = parseBandwidthUnit(request.bandwidthUnit);
  if (!bandwidthUnit.ok) return bandwidthUnit;
  const durationUnit = parseDurationUnit(request.durationUnit);
  if (!durationUnit.ok) return durationUnit;
  const dataSize = parseDecimal(request.dataSize, "dataSize");
  if (!dataSize.ok) return dataSize;
  const bandwidth = parseDecimal(request.bandwidth, "bandwidth", {
    positive: true,
  });
  if (!bandwidth.ok) return bandwidth;

  const bits = multiplyRational(
    dataSize.value,
    dataSizeFactors[dataSizeUnit.value],
  );
  const bitsPerSecond = multiplyRational(
    bandwidth.value,
    bandwidthFactors[bandwidthUnit.value],
  );
  const seconds = divideRational(bits, bitsPerSecond);
  const converted = divideRational(
    seconds,
    durationFactors[durationUnit.value],
  );
  return {
    ok: true,
    value: {
      mode: "download-time",
      duration: formatRational(converted, networkResultSignificantDigits),
      durationUnit: durationUnit.value,
    },
  };
}

function calculateStorage(
  request: UnknownRecord,
): ToolExecutionResult<StorageResult> {
  const bandwidthUnit = parseBandwidthUnit(request.bandwidthUnit);
  if (!bandwidthUnit.ok) return bandwidthUnit;
  const durationUnit = parseDurationUnit(request.durationUnit);
  if (!durationUnit.ok) return durationUnit;
  const dataSizeUnit = parseDataSizeUnit(request.dataSizeUnit);
  if (!dataSizeUnit.ok) return dataSizeUnit;
  const bandwidth = parseDecimal(request.bandwidth, "bandwidth");
  if (!bandwidth.ok) return bandwidth;
  const duration = parseDecimal(request.duration, "duration");
  if (!duration.ok) return duration;

  const bitsPerSecond = multiplyRational(
    bandwidth.value,
    bandwidthFactors[bandwidthUnit.value],
  );
  const seconds = multiplyRational(
    duration.value,
    durationFactors[durationUnit.value],
  );
  const bits = multiplyRational(bitsPerSecond, seconds);
  const converted = divideRational(bits, dataSizeFactors[dataSizeUnit.value]);
  return {
    ok: true,
    value: {
      mode: "storage",
      dataSize: formatRational(converted, networkResultSignificantDigits),
      dataSizeUnit: dataSizeUnit.value,
    },
  };
}

function calculateSla(request: UnknownRecord): ToolExecutionResult<SlaResult> {
  const periodUnit = parseDurationUnit(request.periodUnit, "periodUnit");
  if (!periodUnit.ok) return periodUnit;
  const durationUnit = parseDurationUnit(request.durationUnit);
  if (!durationUnit.ok) return durationUnit;
  const availabilityPercentage = parseDecimal(
    request.availabilityPercentage,
    "availabilityPercentage",
    { maximum: createRational(100n) },
  );
  if (!availabilityPercentage.ok) return availabilityPercentage;
  const period = parseDecimal(request.period, "period", { positive: true });
  if (!period.ok) return period;

  const periodSeconds = multiplyRational(
    period.value,
    durationFactors[periodUnit.value],
  );
  const availabilityRatio = divideRational(
    availabilityPercentage.value,
    createRational(100n),
  );
  const requiredUptimeSeconds = multiplyRational(
    periodSeconds,
    availabilityRatio,
  );
  const allowedDowntimeSeconds = multiplyRational(
    periodSeconds,
    subtractRational(createRational(1n), availabilityRatio),
  );
  const outputFactor = durationFactors[durationUnit.value];
  return {
    ok: true,
    value: {
      mode: "sla",
      requiredUptime: formatRational(
        divideRational(requiredUptimeSeconds, outputFactor),
        networkResultSignificantDigits,
      ),
      allowedDowntime: formatRational(
        divideRational(allowedDowntimeSeconds, outputFactor),
        networkResultSignificantDigits,
      ),
      durationUnit: durationUnit.value,
    },
  };
}

export function calculateNetwork(
  request: NetworkCalculatorRequest,
): ToolExecutionResult<NetworkCalculatorResult> {
  if (!isRecord(request)) {
    return failure("INVALID_INPUT", "Enter a calculation request.", "request");
  }

  switch (request.mode) {
    case "bandwidth":
      return calculateBandwidth(request);
    case "download-time":
      return calculateDownloadTime(request);
    case "storage":
      return calculateStorage(request);
    case "sla":
      return calculateSla(request);
    default:
      return failure(
        "UNSUPPORTED_VALUE",
        "Choose a supported network calculation mode.",
        "mode",
      );
  }
}
