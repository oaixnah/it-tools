import { describe, expect, it } from "vitest";

import {
  convertNumberBase,
  defaultOutputRadices,
  maximumIntegerBitLength,
} from "./transform";
import type {
  BitwiseResult,
  Ieee754Result,
  IntegerConversionResult,
  NumberBaseConverterRequest,
  TwosComplementResult,
} from "./types";

function convert(request: NumberBaseConverterRequest) {
  const result = convertNumberBase(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function integer(
  input: string,
  inputRadix: number,
  outputRadices?: number[],
): IntegerConversionResult {
  const result = convert({
    mode: "integer",
    input,
    inputRadix,
    outputRadices,
  });
  expect(result.mode).toBe("integer");
  return result as IntegerConversionResult;
}

function twos(
  input: string,
  inputRadix: number,
  bitWidth: 8 | 16 | 32 | 64,
): TwosComplementResult {
  const result = convert({
    mode: "twos-complement",
    input,
    inputRadix,
    bitWidth,
  });
  expect(result.mode).toBe("twos-complement");
  return result as TwosComplementResult;
}

function bitwise(
  request: Extract<NumberBaseConverterRequest, { mode: "bitwise" }>,
): BitwiseResult {
  const result = convert(request);
  expect(result.mode).toBe("bitwise");
  return result as BitwiseResult;
}

function ieee754(
  request: Extract<NumberBaseConverterRequest, { mode: "ieee754" }>,
): Ieee754Result {
  const result = convert(request);
  expect(result.mode).toBe("ieee754");
  return result as Ieee754Result;
}

describe("integer base conversion", () => {
  it("converts the default binary, octal, decimal, and hexadecimal outputs", () => {
    expect(defaultOutputRadices).toEqual([2, 8, 10, 16]);
    expect(integer("FF", 16)).toEqual({
      mode: "integer",
      decimal: "255",
      conversions: [
        { radix: 2, value: "11111111" },
        { radix: 8, value: "377" },
        { radix: 10, value: "255" },
        { radix: 16, value: "FF" },
      ],
    });
  });

  it.each([
    ["101010", 2, "42"],
    ["52", 8, "42"],
    ["42", 10, "42"],
    ["16", 36, "42"],
    ["-101010", 2, "-42"],
    ["-0", 10, "0"],
  ])("normalizes %s in base %i", (input, radix, decimal) => {
    expect(integer(input, radix, [10]).decimal).toBe(decimal);
  });

  it("supports the exact 4096-bit boundary", () => {
    const input = "1".repeat(maximumIntegerBitLength);
    const result = integer(input, 2, [16]);
    expect(result.conversions[0]?.value).toHaveLength(1024);
  });

  it("rejects malformed, empty, unsupported, and over-limit inputs", () => {
    expect(
      convertNumberBase({ mode: "integer", input: "", inputRadix: 10 }),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "input" },
    });
    expect(
      convertNumberBase({ mode: "integer", input: "2", inputRadix: 2 }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "input" },
    });
    expect(
      convertNumberBase({ mode: "integer", input: "10", inputRadix: 1 }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "inputRadix" },
    });
    expect(
      convertNumberBase({
        mode: "integer",
        input: `1${"0".repeat(maximumIntegerBitLength)}`,
        inputRadix: 2,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
    expect(
      convertNumberBase({
        mode: "integer",
        input: "10",
        inputRadix: 10,
        outputRadices: [16, 37],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "outputRadices[1]" },
    });
  });
});

describe("two's-complement interpretation", () => {
  it("reports signed and unsigned interpretations of the same bits", () => {
    expect(twos("FF", 16, 8)).toEqual({
      mode: "twos-complement",
      bitWidth: 8,
      bitPattern: "11111111",
      hexadecimal: "FF",
      unsignedDecimal: "255",
      signedDecimal: "-1",
    });
    expect(twos("-128", 10, 8)).toMatchObject({
      hexadecimal: "80",
      unsignedDecimal: "128",
      signedDecimal: "-128",
    });
  });

  it("rejects values outside both signed and unsigned representations", () => {
    expect(
      convertNumberBase({
        mode: "twos-complement",
        input: "256",
        inputRadix: 10,
        bitWidth: 8,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
    expect(
      convertNumberBase({
        mode: "twos-complement",
        input: "-129",
        inputRadix: 10,
        bitWidth: 8,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
    expect(
      convertNumberBase({
        mode: "twos-complement",
        input: "1",
        inputRadix: 10,
        bitWidth: "8" as unknown as 8,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "bitWidth" },
    });
  });
});

describe("fixed-width bitwise operations", () => {
  const binaryRequest = {
    mode: "bitwise" as const,
    left: "AA",
    right: "CC",
    inputRadix: 16,
    bitWidth: 8 as const,
  };

  it.each([
    ["and", "88"],
    ["or", "EE"],
    ["xor", "66"],
  ] as const)("calculates %s", (operation, hexadecimal) => {
    expect(bitwise({ ...binaryRequest, operation })).toMatchObject({
      operation,
      hexadecimal,
    });
  });

  it("calculates NOT and truncates overflowing left shifts", () => {
    expect(
      bitwise({
        mode: "bitwise",
        operation: "not",
        left: "0F",
        inputRadix: 16,
        bitWidth: 8,
      }),
    ).toMatchObject({ hexadecimal: "F0", signedDecimal: "-16" });
    expect(
      bitwise({
        mode: "bitwise",
        operation: "left-shift",
        left: "81",
        shiftAmount: 1,
        inputRadix: 16,
        bitWidth: 8,
      }),
    ).toMatchObject({ hexadecimal: "02", unsignedDecimal: "2" });
  });

  it("distinguishes logical and arithmetic right shifts", () => {
    expect(
      bitwise({
        mode: "bitwise",
        operation: "logical-right-shift",
        left: "80",
        shiftAmount: 1,
        inputRadix: 16,
        bitWidth: 8,
      }),
    ).toMatchObject({ hexadecimal: "40", signedDecimal: "64" });
    expect(
      bitwise({
        mode: "bitwise",
        operation: "arithmetic-right-shift",
        left: "80",
        shiftAmount: 1,
        inputRadix: 16,
        bitWidth: 8,
      }),
    ).toMatchObject({ hexadecimal: "C0", signedDecimal: "-64" });
  });

  it("supports every width and both shift boundaries", () => {
    for (const bitWidth of [8, 16, 32, 64] as const) {
      expect(
        bitwise({
          mode: "bitwise",
          operation: "left-shift",
          left: "1",
          shiftAmount: 0,
          inputRadix: 10,
          bitWidth,
        }).unsignedDecimal,
      ).toBe("1");
      expect(
        bitwise({
          mode: "bitwise",
          operation: "left-shift",
          left: "1",
          shiftAmount: bitWidth - 1,
          inputRadix: 10,
          bitWidth,
        }).bitPattern,
      ).toBe(`1${"0".repeat(bitWidth - 1)}`);
    }
  });

  it("rejects invalid shift amounts and non-integer operands", () => {
    expect(
      convertNumberBase({
        mode: "bitwise",
        operation: "left-shift",
        left: "1",
        shiftAmount: 8,
        inputRadix: 10,
        bitWidth: 8,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "shiftAmount" },
    });
    expect(
      convertNumberBase({
        mode: "bitwise",
        operation: "and",
        left: "1.5",
        right: "1",
        inputRadix: 10,
        bitWidth: 8,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "left" },
    });
  });
});

describe("IEEE-754 inspection", () => {
  it.each([
    ["0", "00000000", 0],
    ["-0", "80000000", 1],
    ["1", "3F800000", 0],
    ["Infinity", "7F800000", 0],
    ["-Infinity", "FF800000", 1],
    ["NaN", "7FC00000", 0],
  ] as const)("encodes binary32 %s", (value, hexadecimal, signBit) => {
    expect(
      ieee754({
        mode: "ieee754",
        direction: "encode",
        format: "binary32",
        value,
      }),
    ).toMatchObject({ hexadecimal, signBit });
  });

  it("applies binary32 rounding before reporting the value", () => {
    const result = ieee754({
      mode: "ieee754",
      direction: "encode",
      format: "binary32",
      value: "1.00000006",
    });
    expect(result.hexadecimal).toBe("3F800001");
    expect(result.value).toBe("1.0000001192092896");
  });

  it.each([
    ["00000001", "subnormal", "1.401298464324817e-45"],
    ["7F7FFFFF", "normal", "3.4028234663852886e+38"],
    ["7F800000", "infinity", "Infinity"],
    ["7FC00001", "nan", "NaN"],
  ] as const)("decodes binary32 %s as %s", (bits, classification, value) => {
    expect(
      ieee754({
        mode: "ieee754",
        direction: "decode",
        format: "binary32",
        bits,
      }),
    ).toMatchObject({ classification, value });
  });

  it("decodes binary64 normal, subnormal, and maximum finite patterns", () => {
    expect(
      ieee754({
        mode: "ieee754",
        direction: "decode",
        format: "binary64",
        bits: "3FF0000000000000",
      }),
    ).toMatchObject({
      classification: "normal",
      value: "1",
      unbiasedExponent: 0,
    });
    expect(
      ieee754({
        mode: "ieee754",
        direction: "decode",
        format: "binary64",
        bits: "0000000000000001",
      }),
    ).toMatchObject({
      classification: "subnormal",
      value: "5e-324",
      unbiasedExponent: -1022,
    });
    expect(
      ieee754({
        mode: "ieee754",
        direction: "decode",
        format: "binary64",
        bits: "7FEFFFFFFFFFFFFF",
      }),
    ).toMatchObject({
      classification: "normal",
      value: "1.7976931348623157e+308",
    });
  });

  it("returns complete bit fields and normalized hexadecimal", () => {
    const result = ieee754({
      mode: "ieee754",
      direction: "decode",
      format: "binary32",
      bits: "0x3f800000",
    });
    expect(result).toMatchObject({
      hexadecimal: "3F800000",
      signBit: 0,
      exponentBits: "01111111",
      fractionBits: "00000000000000000000000",
      bitPattern: "00111111100000000000000000000000",
    });
  });

  it("rejects empty decimal values and incorrectly sized bit patterns", () => {
    expect(
      convertNumberBase({
        mode: "ieee754",
        direction: "encode",
        format: "binary64",
        value: "",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "value" },
    });
    expect(
      convertNumberBase({
        mode: "ieee754",
        direction: "decode",
        format: "binary64",
        bits: "3F800000",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "bits" },
    });
  });
});
