import { describe, expect, it } from "vitest";

import {
  calculateMath,
  mathResultSignificantDigits,
  maximumAverageValueCount,
  maximumCombinatoricsN,
  maximumMathDecimalInputLength,
} from "./transform";
import type { MathCalculatorRequest, MathCalculatorResult } from "./types";

function calculate(request: MathCalculatorRequest): MathCalculatorResult {
  const result = calculateMath(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("percentage calculations", () => {
  it.each([
    [
      {
        mode: "percentage",
        operation: "percentage-of",
        percentage: "12.5",
        value: "80",
      },
      "10",
    ],
    [
      {
        mode: "percentage",
        operation: "what-percentage",
        part: "18",
        whole: "24",
      },
      "75",
    ],
    [
      {
        mode: "percentage",
        operation: "percentage-change",
        original: "80",
        current: "100",
      },
      "25",
    ],
  ] as const)("calculates $operation", (request, expected) => {
    expect(calculate(request)).toMatchObject({ result: expected });
  });

  it("uses the absolute original value for negative percentage changes", () => {
    expect(
      calculate({
        mode: "percentage",
        operation: "percentage-change",
        original: "-100",
        current: "-50",
      }),
    ).toMatchObject({ result: "50" });
    expect(
      calculate({
        mode: "percentage",
        operation: "percentage-change",
        original: "-50",
        current: "-100",
      }),
    ).toMatchObject({ result: "-100" });
  });

  it("allows negative percentage operands", () => {
    expect(
      calculate({
        mode: "percentage",
        operation: "percentage-of",
        percentage: "-25",
        value: "40",
      }),
    ).toMatchObject({ result: "-10" });
  });
});

describe("ratio calculations", () => {
  it.each([
    ["12", "18", "2", "3"],
    ["17", "17", "1", "1"],
    ["100000000000000000000", "250000000000000000000", "2", "5"],
  ])("simplifies %s:%s", (left, right, expectedLeft, expectedRight) => {
    expect(
      calculate({
        mode: "ratio",
        operation: "simplify",
        left,
        right,
      }),
    ).toEqual({
      mode: "ratio",
      operation: "simplify",
      left: expectedLeft,
      right: expectedRight,
    });
  });

  it("solves a:b = c:x with finite decimal values", () => {
    expect(
      calculate({
        mode: "ratio",
        operation: "solve",
        left: "2.5",
        right: "4",
        targetLeft: "10",
      }),
    ).toEqual({
      mode: "ratio",
      operation: "solve",
      result: "16",
    });
  });
});

describe("arithmetic mean", () => {
  it("returns the count, compensated sum, and mean", () => {
    expect(
      calculate({
        mode: "average",
        operation: "arithmetic-mean",
        values: ["10000000000000000", "1", "-10000000000000000"],
      }),
    ).toEqual({
      mode: "average",
      operation: "arithmetic-mean",
      count: "3",
      sum: "1",
      mean: "0.333333333333",
    });
  });

  it("accepts the 1000-value boundary", () => {
    expect(maximumAverageValueCount).toBe(1000);
    expect(
      calculate({
        mode: "average",
        operation: "arithmetic-mean",
        values: Array.from({ length: maximumAverageValueCount }, () => "0.1"),
      }),
    ).toMatchObject({
      count: "1000",
      sum: "100",
      mean: "0.1",
    });
  });
});

describe("decimal parsing and formatting", () => {
  const percentageOf = (value: string) =>
    calculate({
      mode: "percentage",
      operation: "percentage-of",
      percentage: "100",
      value,
    });

  it("accepts decimal and exponent syntax with surrounding whitespace", () => {
    expect(percentageOf("  +1.25e3  ")).toMatchObject({ result: "1250" });
    expect(percentageOf(".125")).toMatchObject({ result: "0.125" });
  });

  it("formats results with twelve significant digits", () => {
    expect(mathResultSignificantDigits).toBe(12);
    expect(percentageOf("1.234567890126")).toMatchObject({
      result: "1.23456789013",
    });
    expect(percentageOf("0.333333333333333")).toMatchObject({
      result: "0.333333333333",
    });
  });

  it("uses stable scientific notation thresholds and normalizes zero", () => {
    expect(percentageOf("0.000001")).toMatchObject({ result: "0.000001" });
    expect(percentageOf("0.0000001")).toMatchObject({ result: "1e-7" });
    expect(percentageOf("1000000000000")).toMatchObject({
      result: "1e+12",
    });
    expect(percentageOf("-0.0")).toMatchObject({ result: "0" });
  });

  it("accepts the input length boundary", () => {
    const value = `1${"0".repeat(maximumMathDecimalInputLength - 1)}`;
    expect(value).toHaveLength(maximumMathDecimalInputLength);
    expect(percentageOf(value)).toMatchObject({ result: "1e+127" });
  });
});

describe("exact combinatorics", () => {
  it.each([
    ["0", "1"],
    ["1", "1"],
    ["10", "3628800"],
  ])("calculates %s factorial", (n, expected) => {
    expect(
      calculate({
        mode: "combinatorics",
        operation: "factorial",
        n,
      }),
    ).toMatchObject({ result: expected });
  });

  it("calculates permutations at both r boundaries", () => {
    expect(
      calculate({
        mode: "combinatorics",
        operation: "permutation",
        n: "10",
        r: "0",
      }),
    ).toMatchObject({ result: "1" });
    expect(
      calculate({
        mode: "combinatorics",
        operation: "permutation",
        n: "10",
        r: "10",
      }),
    ).toMatchObject({ result: "3628800" });
  });

  it("calculates combinations symmetrically", () => {
    const choose = (r: string) =>
      calculate({
        mode: "combinatorics",
        operation: "combination",
        n: "100",
        r,
      });
    expect(choose("3")).toMatchObject({ result: "161700" });
    expect(choose("97")).toEqual(choose("3"));
    expect(choose("0")).toMatchObject({ result: "1" });
    expect(choose("100")).toMatchObject({ result: "1" });
  });

  it("supports the maximum n boundary and serializes exact large results", () => {
    expect(maximumCombinatoricsN).toBe(10_000);
    const result = calculate({
      mode: "combinatorics",
      operation: "factorial",
      n: maximumCombinatoricsN.toString(),
    });
    expect(result).toMatchObject({
      mode: "combinatorics",
      operation: "factorial",
    });
    if (result.mode !== "combinatorics") throw new Error("Unexpected result.");
    expect(result.result).toHaveLength(35_660);
    expect(() => JSON.stringify(result)).not.toThrow();
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });
});

describe("strict validation", () => {
  it.each(["", " ", "NaN", "Infinity", "0x10", "1,000", "1.2.3"])(
    "rejects malformed decimal input %j",
    (value) => {
      expect(
        calculateMath({
          mode: "percentage",
          operation: "percentage-of",
          percentage: "10",
          value,
        }),
      ).toMatchObject({
        ok: false,
        error: {
          code: value.trim() ? "INVALID_INPUT" : "EMPTY_INPUT",
          path: "value",
        },
      });
    },
  );

  it("rejects zero divisors and non-positive ratios", () => {
    expect(
      calculateMath({
        mode: "percentage",
        operation: "what-percentage",
        part: "1",
        whole: "0",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "whole" },
    });
    expect(
      calculateMath({
        mode: "percentage",
        operation: "percentage-change",
        original: "-0",
        current: "1",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "original" },
    });
    expect(
      calculateMath({
        mode: "ratio",
        operation: "simplify",
        left: "0",
        right: "2",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "left" },
    });
    expect(
      calculateMath({
        mode: "ratio",
        operation: "solve",
        left: "1",
        right: "-2",
        targetLeft: "3",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "right" },
    });
  });

  it("rejects empty and oversized average lists with indexed paths", () => {
    expect(
      calculateMath({
        mode: "average",
        operation: "arithmetic-mean",
        values: [],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "values" },
    });
    expect(
      calculateMath({
        mode: "average",
        operation: "arithmetic-mean",
        values: Array.from({ length: maximumAverageValueCount + 1 }, () => "1"),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "values" },
    });
    expect(
      calculateMath({
        mode: "average",
        operation: "arithmetic-mean",
        values: ["1", "bad"],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "values[1]" },
    });
  });

  it("rejects invalid and over-limit combinatorics inputs", () => {
    expect(
      calculateMath({
        mode: "combinatorics",
        operation: "factorial",
        n: "-1",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "n" },
    });
    expect(
      calculateMath({
        mode: "combinatorics",
        operation: "combination",
        n: "5",
        r: "6",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "r" },
    });
    expect(
      calculateMath({
        mode: "combinatorics",
        operation: "factorial",
        n: String(maximumCombinatoricsN + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "n" },
    });
  });

  it("rejects oversized inputs and non-finite intermediate results", () => {
    expect(
      calculateMath({
        mode: "percentage",
        operation: "percentage-of",
        percentage: "100",
        value: "1".repeat(maximumMathDecimalInputLength + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "value" },
    });
    expect(
      calculateMath({
        mode: "percentage",
        operation: "percentage-of",
        percentage: "100",
        value: "1e-400",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "value" },
    });
    expect(
      calculateMath({
        mode: "percentage",
        operation: "percentage-change",
        original: "-1e308",
        current: "1e308",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "result" },
    });
    expect(
      calculateMath({
        mode: "average",
        operation: "arithmetic-mean",
        values: ["1e308", "1e308"],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "values[1]" },
    });
  });

  it("rejects unsupported runtime discriminants", () => {
    expect(
      calculateMath({
        mode: "unknown",
      } as unknown as MathCalculatorRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "mode" },
    });
    expect(
      calculateMath({
        mode: "ratio",
        operation: "unknown",
      } as unknown as MathCalculatorRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "operation" },
    });
    expect(
      calculateMath(null as unknown as MathCalculatorRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "request" },
    });
  });
});
