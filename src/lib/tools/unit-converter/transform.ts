import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  UnitCatalog,
  UnitCategory,
  UnitConversionRequest,
  UnitConversionResult,
  UnitIdByCategory,
} from "./types";

export const maximumUnitInputLength = 128;
export const unitConversionSignificantDigits = 12;

const maximumDecimalExponent = 1000;
const decimalPattern =
  /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?$/iu;

interface Rational {
  numerator: bigint;
  denominator: bigint;
}

type UnitFactors = {
  readonly [Category in UnitCategory]: Readonly<
    Record<UnitIdByCategory[Category], Rational>
  >;
};

function ratio(numerator: bigint, denominator = 1n): Rational {
  if (denominator === 0n)
    throw new Error("A rational denominator cannot be zero.");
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

function add(left: Rational, right: Rational): Rational {
  return ratio(
    left.numerator * right.denominator + right.numerator * left.denominator,
    left.denominator * right.denominator,
  );
}

function subtract(left: Rational, right: Rational): Rational {
  return add(left, ratio(-right.numerator, right.denominator));
}

export const unitCatalog = {
  length: [
    { id: "millimeter", symbol: "mm" },
    { id: "centimeter", symbol: "cm" },
    { id: "meter", symbol: "m" },
    { id: "kilometer", symbol: "km" },
    { id: "inch", symbol: "in" },
    { id: "foot", symbol: "ft" },
    { id: "mile", symbol: "mi" },
  ],
  area: [
    { id: "square-centimeter", symbol: "cm²" },
    { id: "square-meter", symbol: "m²" },
    { id: "square-kilometer", symbol: "km²" },
    { id: "hectare", symbol: "ha" },
    { id: "square-foot", symbol: "ft²" },
    { id: "acre", symbol: "acre" },
    { id: "square-mile", symbol: "mi²" },
  ],
  mass: [
    { id: "milligram", symbol: "mg" },
    { id: "gram", symbol: "g" },
    { id: "kilogram", symbol: "kg" },
    { id: "metric-tonne", symbol: "t" },
    { id: "ounce", symbol: "oz" },
    { id: "pound", symbol: "lb" },
  ],
  temperature: [
    { id: "celsius", symbol: "°C" },
    { id: "fahrenheit", symbol: "°F" },
    { id: "kelvin", symbol: "K" },
    { id: "rankine", symbol: "°R" },
  ],
  speed: [
    { id: "meter-per-second", symbol: "m/s" },
    { id: "kilometer-per-hour", symbol: "km/h" },
    { id: "mile-per-hour", symbol: "mph" },
    { id: "foot-per-second", symbol: "ft/s" },
    { id: "knot", symbol: "kn" },
  ],
  pressure: [
    { id: "pascal", symbol: "Pa" },
    { id: "kilopascal", symbol: "kPa" },
    { id: "megapascal", symbol: "MPa" },
    { id: "bar", symbol: "bar" },
    { id: "pound-per-square-inch", symbol: "psi" },
    { id: "standard-atmosphere", symbol: "atm" },
    { id: "torr", symbol: "Torr" },
  ],
  energy: [
    { id: "joule", symbol: "J" },
    { id: "kilojoule", symbol: "kJ" },
    { id: "watt-hour", symbol: "Wh" },
    { id: "kilowatt-hour", symbol: "kWh" },
    { id: "calorie", symbol: "cal" },
    { id: "kilocalorie", symbol: "kcal" },
  ],
  "data-capacity": [
    { id: "bit", symbol: "bit" },
    { id: "byte", symbol: "B" },
    { id: "kilobit", symbol: "kbit" },
    { id: "kilobyte", symbol: "kB" },
    { id: "megabit", symbol: "Mbit" },
    { id: "megabyte", symbol: "MB" },
    { id: "gigabit", symbol: "Gbit" },
    { id: "gigabyte", symbol: "GB" },
    { id: "kibibit", symbol: "Kibit" },
    { id: "kibibyte", symbol: "KiB" },
    { id: "mebibit", symbol: "Mibit" },
    { id: "mebibyte", symbol: "MiB" },
    { id: "gibibit", symbol: "Gibit" },
    { id: "gibibyte", symbol: "GiB" },
  ],
} as const satisfies UnitCatalog;

const unitFactors = {
  length: {
    millimeter: ratio(1n, 1000n),
    centimeter: ratio(1n, 100n),
    meter: ratio(1n),
    kilometer: ratio(1000n),
    inch: ratio(127n, 5000n),
    foot: ratio(381n, 1250n),
    mile: ratio(201168n, 125n),
  },
  area: {
    "square-centimeter": ratio(1n, 10_000n),
    "square-meter": ratio(1n),
    "square-kilometer": ratio(1_000_000n),
    hectare: ratio(10_000n),
    "square-foot": ratio(145_161n, 1_562_500n),
    acre: ratio(316_160_658n, 78_125n),
    "square-mile": ratio(40_468_564_224n, 15_625n),
  },
  mass: {
    milligram: ratio(1n, 1_000_000n),
    gram: ratio(1n, 1000n),
    kilogram: ratio(1n),
    "metric-tonne": ratio(1000n),
    ounce: ratio(45_359_237n, 1_600_000_000n),
    pound: ratio(45_359_237n, 100_000_000n),
  },
  temperature: {
    celsius: ratio(1n),
    fahrenheit: ratio(1n),
    kelvin: ratio(1n),
    rankine: ratio(1n),
  },
  speed: {
    "meter-per-second": ratio(1n),
    "kilometer-per-hour": ratio(5n, 18n),
    "mile-per-hour": ratio(1397n, 3125n),
    "foot-per-second": ratio(381n, 1250n),
    knot: ratio(463n, 900n),
  },
  pressure: {
    pascal: ratio(1n),
    kilopascal: ratio(1000n),
    megapascal: ratio(1_000_000n),
    bar: ratio(100_000n),
    "pound-per-square-inch": ratio(
      1_112_055_403_815_125_000_000n,
      161_290_000_000_000_000n,
    ),
    "standard-atmosphere": ratio(101_325n),
    torr: ratio(20_265n, 152n),
  },
  energy: {
    joule: ratio(1n),
    kilojoule: ratio(1000n),
    "watt-hour": ratio(3600n),
    "kilowatt-hour": ratio(3_600_000n),
    calorie: ratio(523n, 125n),
    kilocalorie: ratio(4184n),
  },
  "data-capacity": {
    bit: ratio(1n),
    byte: ratio(8n),
    kilobit: ratio(1000n),
    kilobyte: ratio(8000n),
    megabit: ratio(1_000_000n),
    megabyte: ratio(8_000_000n),
    gigabit: ratio(1_000_000_000n),
    gigabyte: ratio(8_000_000_000n),
    kibibit: ratio(1024n),
    kibibyte: ratio(8192n),
    mebibit: ratio(1_048_576n),
    mebibyte: ratio(8_388_608n),
    gibibit: ratio(1_073_741_824n),
    gibibyte: ratio(8_589_934_592n),
  },
} as const satisfies UnitFactors;

function failure(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function parseDecimal(value: unknown): ToolExecutionResult<Rational> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a decimal value.", "value");
  }

  const normalized = value.trim();
  if (normalized.length > maximumUnitInputLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Values cannot exceed ${maximumUnitInputLength} characters.`,
      "value",
    );
  }

  const match = decimalPattern.exec(normalized);
  if (!match) {
    return failure("INVALID_INPUT", "Enter a finite decimal value.", "value");
  }

  const exponent = BigInt(match[5] ?? "0");
  if (
    exponent > BigInt(maximumDecimalExponent) ||
    exponent < BigInt(-maximumDecimalExponent)
  ) {
    return failure(
      "LIMIT_EXCEEDED",
      `The decimal exponent must be between -${maximumDecimalExponent} and ${maximumDecimalExponent}.`,
      "value",
    );
  }

  const integerDigits = match[2] ?? "0";
  const fractionDigits = match[3] ?? match[4] ?? "";
  const digits = `${integerDigits}${fractionDigits}`;
  let numerator = BigInt(digits);
  if (match[1] === "-") numerator = -numerator;

  const scale = fractionDigits.length - Number(exponent);
  return scale >= 0
    ? { ok: true, value: ratio(numerator, 10n ** BigInt(scale)) }
    : {
        ok: true,
        value: ratio(numerator * 10n ** BigInt(-scale)),
      };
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
  const scale = unitConversionSignificantDigits - 1 - exponent;
  const scaledNumerator =
    scale >= 0 ? numerator * 10n ** BigInt(scale) : numerator;
  const scaledDenominator =
    scale >= 0 ? value.denominator : value.denominator * 10n ** BigInt(-scale);
  let rounded = scaledNumerator / scaledDenominator;
  const remainder = scaledNumerator % scaledDenominator;
  if (remainder * 2n >= scaledDenominator) rounded += 1n;

  const overflow = 10n ** BigInt(unitConversionSignificantDigits);
  if (rounded >= overflow) {
    rounded /= 10n;
    exponent += 1;
  }

  const digits = rounded
    .toString()
    .padStart(unitConversionSignificantDigits, "0");
  let formatted: string;
  if (exponent < -6 || exponent >= 12) {
    const fraction = digits.slice(1).replace(/0+$/u, "");
    const coefficient = fraction ? `${digits[0]}.${fraction}` : digits[0]!;
    formatted = `${coefficient}e${exponent >= 0 ? "+" : ""}${exponent}`;
  } else {
    const decimalPosition = exponent + 1;
    if (decimalPosition >= unitConversionSignificantDigits) {
      formatted = `${digits}${"0".repeat(
        decimalPosition - unitConversionSignificantDigits,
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

function isUnitCategory(value: unknown): value is UnitCategory {
  return typeof value === "string" && Object.hasOwn(unitCatalog, value);
}

function hasUnit<Category extends UnitCategory>(
  category: Category,
  unit: unknown,
): unit is UnitIdByCategory[Category] {
  return (
    typeof unit === "string" &&
    unitCatalog[category].some((definition) => definition.id === unit)
  );
}

function toCelsius(
  value: Rational,
  unit: UnitIdByCategory["temperature"],
): Rational {
  switch (unit) {
    case "celsius":
      return value;
    case "fahrenheit":
      return multiply(subtract(value, ratio(32n)), ratio(5n, 9n));
    case "kelvin":
      return subtract(value, ratio(27_315n, 100n));
    case "rankine":
      return subtract(multiply(value, ratio(5n, 9n)), ratio(27_315n, 100n));
  }
}

function fromCelsius(
  value: Rational,
  unit: UnitIdByCategory["temperature"],
): Rational {
  switch (unit) {
    case "celsius":
      return value;
    case "fahrenheit":
      return add(multiply(value, ratio(9n, 5n)), ratio(32n));
    case "kelvin":
      return add(value, ratio(27_315n, 100n));
    case "rankine":
      return multiply(add(value, ratio(27_315n, 100n)), ratio(9n, 5n));
  }
}

function convertWithinCategory<Category extends UnitCategory>(
  category: Category,
  value: Rational,
  fromUnit: UnitIdByCategory[Category],
  toUnit: UnitIdByCategory[Category],
): Rational {
  if (category === "temperature") {
    return fromCelsius(
      toCelsius(value, fromUnit as UnitIdByCategory["temperature"]),
      toUnit as UnitIdByCategory["temperature"],
    );
  }

  const factors = unitFactors[category] as Readonly<Record<string, Rational>>;
  return divide(multiply(value, factors[fromUnit]!), factors[toUnit]!);
}

export function convertUnit(
  request: UnitConversionRequest,
): ToolExecutionResult<UnitConversionResult> {
  const candidate = request as Partial<UnitConversionRequest>;
  if (!isUnitCategory(candidate?.category)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a supported unit category.",
      "category",
    );
  }

  const category = candidate.category;
  if (!hasUnit(category, candidate.fromUnit)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a source unit from the selected category.",
      "fromUnit",
    );
  }
  if (!hasUnit(category, candidate.toUnit)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a target unit from the selected category.",
      "toUnit",
    );
  }

  const parsed = parseDecimal(candidate.value);
  if (!parsed.ok) return parsed;
  const converted = convertWithinCategory(
    category,
    parsed.value,
    candidate.fromUnit,
    candidate.toUnit,
  );
  return {
    ok: true,
    value: {
      category,
      inputValue: candidate.value!.trim(),
      fromUnit: candidate.fromUnit,
      convertedValue: formatRational(converted),
      toUnit: candidate.toUnit,
    } as UnitConversionResult,
  };
}
