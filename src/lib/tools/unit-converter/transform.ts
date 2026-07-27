import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import {
  addRational,
  createRational,
  divideRational,
  formatRational,
  multiplyRational,
  parseExactDecimal,
  subtractRational,
  type Rational,
} from "@/lib/tools/exact-rational";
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

type UnitFactors = {
  readonly [Category in UnitCategory]: Readonly<
    Record<UnitIdByCategory[Category], Rational>
  >;
};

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
    millimeter: createRational(1n, 1000n),
    centimeter: createRational(1n, 100n),
    meter: createRational(1n),
    kilometer: createRational(1000n),
    inch: createRational(127n, 5000n),
    foot: createRational(381n, 1250n),
    mile: createRational(201168n, 125n),
  },
  area: {
    "square-centimeter": createRational(1n, 10_000n),
    "square-meter": createRational(1n),
    "square-kilometer": createRational(1_000_000n),
    hectare: createRational(10_000n),
    "square-foot": createRational(145_161n, 1_562_500n),
    acre: createRational(316_160_658n, 78_125n),
    "square-mile": createRational(40_468_564_224n, 15_625n),
  },
  mass: {
    milligram: createRational(1n, 1_000_000n),
    gram: createRational(1n, 1000n),
    kilogram: createRational(1n),
    "metric-tonne": createRational(1000n),
    ounce: createRational(45_359_237n, 1_600_000_000n),
    pound: createRational(45_359_237n, 100_000_000n),
  },
  temperature: {
    celsius: createRational(1n),
    fahrenheit: createRational(1n),
    kelvin: createRational(1n),
    rankine: createRational(1n),
  },
  speed: {
    "meter-per-second": createRational(1n),
    "kilometer-per-hour": createRational(5n, 18n),
    "mile-per-hour": createRational(1397n, 3125n),
    "foot-per-second": createRational(381n, 1250n),
    knot: createRational(463n, 900n),
  },
  pressure: {
    pascal: createRational(1n),
    kilopascal: createRational(1000n),
    megapascal: createRational(1_000_000n),
    bar: createRational(100_000n),
    "pound-per-square-inch": createRational(
      1_112_055_403_815_125_000_000n,
      161_290_000_000_000_000n,
    ),
    "standard-atmosphere": createRational(101_325n),
    torr: createRational(20_265n, 152n),
  },
  energy: {
    joule: createRational(1n),
    kilojoule: createRational(1000n),
    "watt-hour": createRational(3600n),
    "kilowatt-hour": createRational(3_600_000n),
    calorie: createRational(523n, 125n),
    kilocalorie: createRational(4184n),
  },
  "data-capacity": {
    bit: createRational(1n),
    byte: createRational(8n),
    kilobit: createRational(1000n),
    kilobyte: createRational(8000n),
    megabit: createRational(1_000_000n),
    megabyte: createRational(8_000_000n),
    gigabit: createRational(1_000_000_000n),
    gigabyte: createRational(8_000_000_000n),
    kibibit: createRational(1024n),
    kibibyte: createRational(8192n),
    mebibit: createRational(1_048_576n),
    mebibyte: createRational(8_388_608n),
    gibibit: createRational(1_073_741_824n),
    gibibyte: createRational(8_589_934_592n),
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

  const parsed = parseExactDecimal(normalized, maximumDecimalExponent);
  if (!parsed.ok && parsed.reason === "invalid") {
    return failure("INVALID_INPUT", "Enter a finite decimal value.", "value");
  }
  if (!parsed.ok) {
    return failure(
      "LIMIT_EXCEEDED",
      `The decimal exponent must be between -${maximumDecimalExponent} and ${maximumDecimalExponent}.`,
      "value",
    );
  }

  return { ok: true, value: parsed.value };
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
      return multiplyRational(
        subtractRational(value, createRational(32n)),
        createRational(5n, 9n),
      );
    case "kelvin":
      return subtractRational(value, createRational(27_315n, 100n));
    case "rankine":
      return subtractRational(
        multiplyRational(value, createRational(5n, 9n)),
        createRational(27_315n, 100n),
      );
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
      return addRational(
        multiplyRational(value, createRational(9n, 5n)),
        createRational(32n),
      );
    case "kelvin":
      return addRational(value, createRational(27_315n, 100n));
    case "rankine":
      return multiplyRational(
        addRational(value, createRational(27_315n, 100n)),
        createRational(9n, 5n),
      );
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
  return divideRational(
    multiplyRational(value, factors[fromUnit]!),
    factors[toUnit]!,
  );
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
      convertedValue: formatRational(
        converted,
        unitConversionSignificantDigits,
      ),
      toUnit: candidate.toUnit,
    } as UnitConversionResult,
  };
}
