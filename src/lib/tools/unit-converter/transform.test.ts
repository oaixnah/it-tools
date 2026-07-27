import { describe, expect, it } from "vitest";

import {
  convertUnit,
  maximumUnitInputLength,
  unitCatalog,
  unitConversionSignificantDigits,
} from "./transform";
import type {
  UnitCategory,
  UnitConversionRequest,
  UnitConversionResult,
} from "./types";

function convert(request: UnitConversionRequest): UnitConversionResult {
  const result = convertUnit(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("unit catalog", () => {
  it("publishes the stable category and symbol catalog", () => {
    expect(Object.keys(unitCatalog)).toEqual([
      "length",
      "area",
      "mass",
      "temperature",
      "speed",
      "pressure",
      "energy",
      "data-capacity",
    ]);
    expect(unitCatalog.length.map(({ symbol }) => symbol)).toEqual([
      "mm",
      "cm",
      "m",
      "km",
      "in",
      "ft",
      "mi",
    ]);
    expect(unitCatalog.area.map(({ symbol }) => symbol)).toEqual([
      "cm²",
      "m²",
      "km²",
      "ha",
      "ft²",
      "acre",
      "mi²",
    ]);
    expect(unitCatalog.mass.map(({ symbol }) => symbol)).toEqual([
      "mg",
      "g",
      "kg",
      "t",
      "oz",
      "lb",
    ]);
    expect(unitCatalog.temperature.map(({ symbol }) => symbol)).toEqual([
      "°C",
      "°F",
      "K",
      "°R",
    ]);
    expect(unitCatalog.speed.map(({ symbol }) => symbol)).toEqual([
      "m/s",
      "km/h",
      "mph",
      "ft/s",
      "kn",
    ]);
    expect(unitCatalog.pressure.map(({ symbol }) => symbol)).toEqual([
      "Pa",
      "kPa",
      "MPa",
      "bar",
      "psi",
      "atm",
      "Torr",
    ]);
    expect(unitCatalog.energy.map(({ symbol }) => symbol)).toEqual([
      "J",
      "kJ",
      "Wh",
      "kWh",
      "cal",
      "kcal",
    ]);
    expect(unitCatalog["data-capacity"].map(({ symbol }) => symbol)).toEqual([
      "bit",
      "B",
      "kbit",
      "kB",
      "Mbit",
      "MB",
      "Gbit",
      "GB",
      "Kibit",
      "KiB",
      "Mibit",
      "MiB",
      "Gibit",
      "GiB",
    ]);
  });

  it("keeps unit IDs unique and every catalog entry convertible", () => {
    for (const category of Object.keys(unitCatalog) as UnitCategory[]) {
      const definitions = unitCatalog[category];
      expect(new Set(definitions.map(({ id }) => id)).size).toBe(
        definitions.length,
      );
      for (const definition of definitions) {
        const result = convertUnit({
          category,
          value: "1",
          fromUnit: definition.id,
          toUnit: definition.id,
        } as UnitConversionRequest);
        expect(result).toMatchObject({
          ok: true,
          value: { category, convertedValue: "1" },
        });
      }
    }
  });
});

describe("linear unit conversion", () => {
  it.each([
    [
      {
        category: "length",
        value: "1",
        fromUnit: "mile",
        toUnit: "meter",
      },
      "1609.344",
    ],
    [
      {
        category: "area",
        value: "1",
        fromUnit: "acre",
        toUnit: "square-meter",
      },
      "4046.8564224",
    ],
    [
      {
        category: "mass",
        value: "1",
        fromUnit: "pound",
        toUnit: "kilogram",
      },
      "0.45359237",
    ],
    [
      {
        category: "speed",
        value: "1",
        fromUnit: "knot",
        toUnit: "meter-per-second",
      },
      "0.514444444444",
    ],
    [
      {
        category: "pressure",
        value: "1",
        fromUnit: "pound-per-square-inch",
        toUnit: "pascal",
      },
      "6894.75729317",
    ],
    [
      {
        category: "energy",
        value: "1",
        fromUnit: "kilowatt-hour",
        toUnit: "joule",
      },
      "3600000",
    ],
  ] as const)("converts an authoritative %s value", (request, expected) => {
    expect(convert(request).convertedValue).toBe(expected);
  });

  it("converts exact values in both directions", () => {
    expect(
      convert({
        category: "length",
        value: "0.0254",
        fromUnit: "meter",
        toUnit: "inch",
      }).convertedValue,
    ).toBe("1");
    expect(
      convert({
        category: "area",
        value: "10000",
        fromUnit: "square-meter",
        toUnit: "hectare",
      }).convertedValue,
    ).toBe("1");
    expect(
      convert({
        category: "mass",
        value: "0.45359237",
        fromUnit: "kilogram",
        toUnit: "pound",
      }).convertedValue,
    ).toBe("1");
    expect(
      convert({
        category: "speed",
        value: "0.44704",
        fromUnit: "meter-per-second",
        toUnit: "mile-per-hour",
      }).convertedValue,
    ).toBe("1");
    expect(
      convert({
        category: "pressure",
        value: "760",
        fromUnit: "torr",
        toUnit: "standard-atmosphere",
      }).convertedValue,
    ).toBe("1");
    expect(
      convert({
        category: "energy",
        value: "4.184",
        fromUnit: "joule",
        toUnit: "calorie",
      }).convertedValue,
    ).toBe("1");
  });
});

describe("temperature conversion", () => {
  it.each([
    ["32", "fahrenheit", "celsius", "0"],
    ["100", "celsius", "fahrenheit", "212"],
    ["0", "kelvin", "celsius", "-273.15"],
    ["0", "rankine", "celsius", "-273.15"],
    ["273.15", "kelvin", "rankine", "491.67"],
  ] as const)("converts %s %s to %s", (value, fromUnit, toUnit, expected) => {
    expect(
      convert({
        category: "temperature",
        value,
        fromUnit,
        toUnit,
      }).convertedValue,
    ).toBe(expected);
  });

  it("allows mathematically valid negative measurements", () => {
    expect(
      convert({
        category: "temperature",
        value: "-500",
        fromUnit: "celsius",
        toUnit: "kelvin",
      }).convertedValue,
    ).toBe("-226.85");
  });
});

describe("data-capacity conversion", () => {
  it("strictly separates SI and IEC prefixes", () => {
    expect(
      convert({
        category: "data-capacity",
        value: "1",
        fromUnit: "kibibyte",
        toUnit: "kilobyte",
      }).convertedValue,
    ).toBe("1.024");
    expect(
      convert({
        category: "data-capacity",
        value: "1",
        fromUnit: "gigabyte",
        toUnit: "gibibyte",
      }).convertedValue,
    ).toBe("0.931322574615");
  });

  it("preserves the eight-bit byte relationship for both prefix systems", () => {
    expect(
      convert({
        category: "data-capacity",
        value: "1",
        fromUnit: "byte",
        toUnit: "bit",
      }).convertedValue,
    ).toBe("8");
    expect(
      convert({
        category: "data-capacity",
        value: "1",
        fromUnit: "mebibyte",
        toUnit: "mebibit",
      }).convertedValue,
    ).toBe("8");
    expect(
      convert({
        category: "data-capacity",
        value: "8",
        fromUnit: "megabit",
        toUnit: "megabyte",
      }).convertedValue,
    ).toBe("1");
  });
});

describe("decimal parsing and formatting", () => {
  const identity = (value: string) =>
    convert({
      category: "length",
      value,
      fromUnit: "meter",
      toUnit: "meter",
    });

  it("accepts integers, decimals, exponent notation, and surrounding space", () => {
    expect(identity("42").convertedValue).toBe("42");
    expect(identity(".125").convertedValue).toBe("0.125");
    expect(identity("1.25e3").convertedValue).toBe("1250");
    expect(identity("  +1.25  ")).toMatchObject({
      inputValue: "+1.25",
      convertedValue: "1.25",
    });
  });

  it("rounds to twelve significant digits away from zero at a tie", () => {
    expect(unitConversionSignificantDigits).toBe(12);
    expect(identity("1.234567890125").convertedValue).toBe("1.23456789013");
    expect(identity("-1.234567890125").convertedValue).toBe("-1.23456789013");
    expect(identity("0.333333333333333").convertedValue).toBe("0.333333333333");
  });

  it("uses scientific notation only outside the fixed-format thresholds", () => {
    expect(identity("0.000001").convertedValue).toBe("0.000001");
    expect(identity("0.0000001").convertedValue).toBe("1e-7");
    expect(identity("999999999999").convertedValue).toBe("999999999999");
    expect(identity("1000000000000").convertedValue).toBe("1e+12");
  });

  it("normalizes positive and negative zero", () => {
    expect(identity("0").convertedValue).toBe("0");
    expect(identity("-0.000e1000").convertedValue).toBe("0");
  });

  it("supports the input-length boundary", () => {
    const value = `1${"0".repeat(maximumUnitInputLength - 1)}`;
    expect(value).toHaveLength(maximumUnitInputLength);
    expect(identity(value).convertedValue).toBe("1e+127");
  });
});

describe("strict validation", () => {
  const request = {
    category: "length",
    value: "1",
    fromUnit: "meter",
    toUnit: "foot",
  } as const;

  it.each(["", "   "])("rejects empty input %j", (value) => {
    expect(convertUnit({ ...request, value })).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "value" },
    });
  });

  it.each(["NaN", "Infinity", "1,000", "0x10", "1.2.3"])(
    "rejects malformed or non-finite input %s",
    (value) => {
      expect(convertUnit({ ...request, value })).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT", path: "value" },
      });
    },
  );

  it("rejects excessive input length and decimal exponents", () => {
    expect(
      convertUnit({
        ...request,
        value: "1".repeat(maximumUnitInputLength + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "value" },
    });
    expect(convertUnit({ ...request, value: "1e1001" })).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "value" },
    });
    expect(convertUnit({ ...request, value: "1e-1001" })).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "value" },
    });
  });

  it("rejects unknown categories and units at their exact paths", () => {
    expect(
      convertUnit({
        ...request,
        category: "volume",
      } as unknown as UnitConversionRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "category" },
    });
    expect(
      convertUnit({
        ...request,
        fromUnit: "liter",
      } as unknown as UnitConversionRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "fromUnit" },
    });
    expect(
      convertUnit({
        ...request,
        toUnit: "kilogram",
      } as unknown as UnitConversionRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "toUnit" },
    });
  });
});
