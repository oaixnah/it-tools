import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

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

interface Rational {
  numerator: bigint;
  denominator: bigint;
}

type UnknownRecord = Record<string, unknown>;

const decimalPattern =
  /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?$/iu;

function ratio(numerator: bigint, denominator = 1n): Rational {
  if (denominator === 0n) {
    throw new Error("A rational denominator cannot be zero.");
  }
  if (numerator === 0n) return { numerator: 0n, denominator: 1n };

  const sign = denominator < 0n ? -1n : 1n;
  let left = numerator < 0n ? -numerator : numerator;
  let right = denominator < 0n ? -denominator : denominator;
  while (right !== 0n) {
    const remainder = left % right;
    left = right;
    right = remainder;
  }
  return {
    numerator: (numerator / left) * sign,
    denominator: (denominator < 0n ? -denominator : denominator) / left,
  };
}

function multiply(left: Rational, right: Rational): Rational {
  return ratio(
    left.numerator * right.numerator,
    left.denominator * right.denominator,
  );
}

function divide(left: Rational, right: Rational): Rational {
  return ratio(
    left.numerator * right.denominator,
    left.denominator * right.numerator,
  );
}

function subtract(left: Rational, right: Rational): Rational {
  return ratio(
    left.numerator * right.denominator - right.numerator * left.denominator,
    left.denominator * right.denominator,
  );
}

const dataSizeFactors: Readonly<Record<DataSizeUnitId, Rational>> = {
  bit: ratio(1n),
  byte: ratio(8n),
  kilobyte: ratio(8_000n),
  megabyte: ratio(8_000_000n),
  gigabyte: ratio(8_000_000_000n),
  terabyte: ratio(8_000_000_000_000n),
  kibibyte: ratio(8_192n),
  mebibyte: ratio(8_388_608n),
  gibibyte: ratio(8_589_934_592n),
  tebibyte: ratio(8_796_093_022_208n),
};

const bandwidthFactors: Readonly<Record<BandwidthUnitId, Rational>> = {
  "bit-per-second": ratio(1n),
  "kilobit-per-second": ratio(1_000n),
  "megabit-per-second": ratio(1_000_000n),
  "gigabit-per-second": ratio(1_000_000_000n),
  "terabit-per-second": ratio(1_000_000_000_000n),
};

const durationFactors: Readonly<Record<DurationUnitId, Rational>> = {
  millisecond: ratio(1n, 1_000n),
  second: ratio(1n),
  minute: ratio(60n),
  hour: ratio(3_600n),
  day: ratio(86_400n),
  week: ratio(604_800n),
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

  const match = decimalPattern.exec(normalized);
  if (!match) {
    return failure("INVALID_INPUT", "Enter a finite decimal value.", path);
  }

  const exponent = BigInt(match[5] ?? "0");
  if (
    exponent > BigInt(maximumNetworkDecimalExponent) ||
    exponent < BigInt(-maximumNetworkDecimalExponent)
  ) {
    return failure(
      "LIMIT_EXCEEDED",
      `The decimal exponent must be between -${maximumNetworkDecimalExponent} and ${maximumNetworkDecimalExponent}.`,
      path,
    );
  }

  const integerDigits = match[2] ?? "0";
  const fractionDigits = match[3] ?? match[4] ?? "";
  let numerator = BigInt(`${integerDigits}${fractionDigits}`);
  if (match[1] === "-") numerator = -numerator;
  const scale = fractionDigits.length - Number(exponent);
  const parsed =
    scale >= 0
      ? ratio(numerator, 10n ** BigInt(scale))
      : ratio(numerator * 10n ** BigInt(-scale));

  if (parsed.numerator < 0n) {
    return failure("INVALID_INPUT", "Enter a non-negative value.", path);
  }
  if (options.positive && parsed.numerator === 0n) {
    return failure("INVALID_INPUT", "Enter a value greater than zero.", path);
  }
  if (
    options.maximum &&
    parsed.numerator * options.maximum.denominator >
      options.maximum.numerator * parsed.denominator
  ) {
    return failure(
      "INVALID_INPUT",
      "Enter a value within the supported range.",
      path,
    );
  }

  return { ok: true, value: parsed };
}

function adjustedDecimalExponent(value: Rational): number {
  const numerator = value.numerator < 0n ? -value.numerator : value.numerator;
  let exponent =
    numerator.toString().length - value.denominator.toString().length;
  const belowPower =
    exponent >= 0
      ? numerator < value.denominator * 10n ** BigInt(exponent)
      : numerator * 10n ** BigInt(-exponent) < value.denominator;
  if (belowPower) exponent -= 1;
  return exponent;
}

function formatRational(value: Rational): string {
  if (value.numerator === 0n) return "0";

  const negative = value.numerator < 0n;
  const numerator = negative ? -value.numerator : value.numerator;
  let exponent = adjustedDecimalExponent(value);
  const scale = networkResultSignificantDigits - 1 - exponent;
  const scaledNumerator =
    scale >= 0 ? numerator * 10n ** BigInt(scale) : numerator;
  const scaledDenominator =
    scale >= 0 ? value.denominator : value.denominator * 10n ** BigInt(-scale);
  let rounded = scaledNumerator / scaledDenominator;
  const remainder = scaledNumerator % scaledDenominator;
  if (remainder * 2n >= scaledDenominator) rounded += 1n;

  const overflow = 10n ** BigInt(networkResultSignificantDigits);
  if (rounded >= overflow) {
    rounded /= 10n;
    exponent += 1;
  }

  const digits = rounded
    .toString()
    .padStart(networkResultSignificantDigits, "0");
  let formatted: string;
  if (exponent < -6 || exponent >= 12) {
    const fraction = digits.slice(1).replace(/0+$/u, "");
    const coefficient = fraction ? `${digits[0]}.${fraction}` : digits[0]!;
    formatted = `${coefficient}e${exponent >= 0 ? "+" : ""}${exponent}`;
  } else {
    const decimalPosition = exponent + 1;
    if (decimalPosition >= networkResultSignificantDigits) {
      formatted = `${digits}${"0".repeat(
        decimalPosition - networkResultSignificantDigits,
      )}`;
    } else if (decimalPosition > 0) {
      formatted = `${digits.slice(0, decimalPosition)}.${digits.slice(
        decimalPosition,
      )}`;
    } else {
      formatted = `0.${"0".repeat(-decimalPosition)}${digits}`;
    }
    formatted = formatted.replace(/(?:\.0+|(\.\d*?)0+)$/u, "$1");
  }

  return negative ? `-${formatted}` : formatted;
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

  const bits = multiply(dataSize.value, dataSizeFactors[dataSizeUnit.value]);
  const seconds = multiply(duration.value, durationFactors[durationUnit.value]);
  const bitsPerSecond = divide(bits, seconds);
  const converted = divide(
    bitsPerSecond,
    bandwidthFactors[bandwidthUnit.value],
  );
  return {
    ok: true,
    value: {
      mode: "bandwidth",
      bandwidth: formatRational(converted),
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

  const bits = multiply(dataSize.value, dataSizeFactors[dataSizeUnit.value]);
  const bitsPerSecond = multiply(
    bandwidth.value,
    bandwidthFactors[bandwidthUnit.value],
  );
  const seconds = divide(bits, bitsPerSecond);
  const converted = divide(seconds, durationFactors[durationUnit.value]);
  return {
    ok: true,
    value: {
      mode: "download-time",
      duration: formatRational(converted),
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

  const bitsPerSecond = multiply(
    bandwidth.value,
    bandwidthFactors[bandwidthUnit.value],
  );
  const seconds = multiply(duration.value, durationFactors[durationUnit.value]);
  const bits = multiply(bitsPerSecond, seconds);
  const converted = divide(bits, dataSizeFactors[dataSizeUnit.value]);
  return {
    ok: true,
    value: {
      mode: "storage",
      dataSize: formatRational(converted),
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
    { maximum: ratio(100n) },
  );
  if (!availabilityPercentage.ok) return availabilityPercentage;
  const period = parseDecimal(request.period, "period", { positive: true });
  if (!period.ok) return period;

  const periodSeconds = multiply(
    period.value,
    durationFactors[periodUnit.value],
  );
  const availabilityRatio = divide(availabilityPercentage.value, ratio(100n));
  const requiredUptimeSeconds = multiply(periodSeconds, availabilityRatio);
  const allowedDowntimeSeconds = multiply(
    periodSeconds,
    subtract(ratio(1n), availabilityRatio),
  );
  const outputFactor = durationFactors[durationUnit.value];
  return {
    ok: true,
    value: {
      mode: "sla",
      requiredUptime: formatRational(
        divide(requiredUptimeSeconds, outputFactor),
      ),
      allowedDowntime: formatRational(
        divide(allowedDowntimeSeconds, outputFactor),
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
