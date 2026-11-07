import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

import type {
  AverageResult,
  CombinatoricsResult,
  MathCalculatorRequest,
  MathCalculatorResult,
  PercentageResult,
  RatioResult,
} from "./types";

export const maximumMathDecimalInputLength = 128;
export const maximumAverageValueCount = 1000;
export const maximumCombinatoricsN = 10_000;
export const mathResultSignificantDigits = 12;

const decimalPattern = /^[+-]?(?:(?:\d+(?:\.\d*)?)|(?:\.\d+))(?:e[+-]?\d+)?$/iu;
const integerPattern = /^\+?\d+$/u;

type UnknownRecord = Record<string, unknown>;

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

function parseDecimal(
  value: unknown,
  path: string,
  options: { positive?: boolean; nonzero?: boolean } = {},
): ToolExecutionResult<number> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a decimal value.", path);
  }

  const normalized = value.trim();
  if (normalized.length > maximumMathDecimalInputLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Values cannot exceed ${maximumMathDecimalInputLength} characters.`,
      path,
    );
  }
  if (!decimalPattern.test(normalized)) {
    return failure("INVALID_INPUT", "Enter a finite decimal value.", path);
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return failure("LIMIT_EXCEEDED", "The decimal value is too large.", path);
  }
  const significantText = normalized.split(/e/iu)[0] ?? normalized;
  if (parsed === 0 && /[1-9]/u.test(significantText)) {
    return failure("LIMIT_EXCEEDED", "The decimal value is too small.", path);
  }
  if (options.positive && parsed <= 0) {
    return failure("INVALID_INPUT", "Enter a value greater than zero.", path);
  }
  if (options.nonzero && parsed === 0) {
    return failure("INVALID_INPUT", "Enter a non-zero value.", path);
  }
  return { ok: true, value: parsed };
}

function parsePositiveInteger(
  value: unknown,
  path: string,
): ToolExecutionResult<bigint> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a positive integer.", path);
  }
  const normalized = value.trim();
  if (normalized.length > maximumMathDecimalInputLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Values cannot exceed ${maximumMathDecimalInputLength} characters.`,
      path,
    );
  }
  if (!integerPattern.test(normalized)) {
    return failure("INVALID_INPUT", "Enter a positive integer.", path);
  }
  const parsed = BigInt(normalized);
  if (parsed === 0n) {
    return failure(
      "INVALID_INPUT",
      "Enter an integer greater than zero.",
      path,
    );
  }
  return { ok: true, value: parsed };
}

function parseCombinatoricsInteger(
  value: unknown,
  path: string,
): ToolExecutionResult<number> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a non-negative integer.", path);
  }
  const normalized = value.trim();
  if (normalized.length > maximumMathDecimalInputLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Values cannot exceed ${maximumMathDecimalInputLength} characters.`,
      path,
    );
  }
  if (!integerPattern.test(normalized)) {
    return failure("INVALID_INPUT", "Enter a non-negative integer.", path);
  }
  const parsed = BigInt(normalized);
  if (parsed > BigInt(maximumCombinatoricsN)) {
    return failure(
      "LIMIT_EXCEEDED",
      `Values cannot exceed ${maximumCombinatoricsN}.`,
      path,
    );
  }
  return { ok: true, value: Number(parsed) };
}

function formatFiniteNumber(
  value: number,
  path = "result",
): ToolExecutionResult<string> {
  if (!Number.isFinite(value)) {
    return failure(
      "LIMIT_EXCEEDED",
      "The calculation result is too large.",
      path,
    );
  }
  if (Object.is(value, -0) || value === 0) return { ok: true, value: "0" };

  const precise = value.toPrecision(mathResultSignificantDigits);
  const exponentIndex = precise.toLowerCase().indexOf("e");
  if (exponentIndex >= 0) {
    const coefficient = precise
      .slice(0, exponentIndex)
      .replace(/(?:\.0+|(\.\d*?)0+)$/u, "$1");
    const exponent = Number(precise.slice(exponentIndex + 1));
    return {
      ok: true,
      value: `${coefficient}e${exponent >= 0 ? "+" : ""}${exponent}`,
    };
  }
  return {
    ok: true,
    value: precise.replace(/(?:\.0+|(\.\d*?)0+)$/u, "$1"),
  };
}

function percentage(
  request: UnknownRecord,
): ToolExecutionResult<PercentageResult> {
  const operation = request.operation;
  if (operation === "percentage-of") {
    const percentageValue = parseDecimal(request.percentage, "percentage");
    if (!percentageValue.ok) return percentageValue;
    const value = parseDecimal(request.value, "value");
    if (!value.ok) return value;
    const result = formatFiniteNumber(
      (percentageValue.value / 100) * value.value,
    );
    return result.ok
      ? {
          ok: true,
          value: { mode: "percentage", operation, result: result.value },
        }
      : result;
  }

  if (operation === "what-percentage") {
    const part = parseDecimal(request.part, "part");
    if (!part.ok) return part;
    const whole = parseDecimal(request.whole, "whole", { nonzero: true });
    if (!whole.ok) return whole;
    const result = formatFiniteNumber((part.value / whole.value) * 100);
    return result.ok
      ? {
          ok: true,
          value: { mode: "percentage", operation, result: result.value },
        }
      : result;
  }

  if (operation === "percentage-change") {
    const original = parseDecimal(request.original, "original", {
      nonzero: true,
    });
    if (!original.ok) return original;
    const current = parseDecimal(request.current, "current");
    if (!current.ok) return current;
    const difference = current.value - original.value;
    if (!Number.isFinite(difference)) {
      return failure(
        "LIMIT_EXCEEDED",
        "The calculation result is too large.",
        "result",
      );
    }
    const result = formatFiniteNumber(
      (difference / Math.abs(original.value)) * 100,
    );
    return result.ok
      ? {
          ok: true,
          value: { mode: "percentage", operation, result: result.value },
        }
      : result;
  }

  return failure(
    "UNSUPPORTED_VALUE",
    "Choose a supported percentage operation.",
    "operation",
  );
}

function greatestCommonDivisor(left: bigint, right: bigint): bigint {
  let a = left;
  let b = right;
  while (b !== 0n) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  return a;
}

function ratio(request: UnknownRecord): ToolExecutionResult<RatioResult> {
  const operation = request.operation;
  if (operation === "simplify") {
    const left = parsePositiveInteger(request.left, "left");
    if (!left.ok) return left;
    const right = parsePositiveInteger(request.right, "right");
    if (!right.ok) return right;
    const divisor = greatestCommonDivisor(left.value, right.value);
    return {
      ok: true,
      value: {
        mode: "ratio",
        operation,
        left: (left.value / divisor).toString(),
        right: (right.value / divisor).toString(),
      },
    };
  }

  if (operation === "solve") {
    const left = parseDecimal(request.left, "left", { positive: true });
    if (!left.ok) return left;
    const right = parseDecimal(request.right, "right", { positive: true });
    if (!right.ok) return right;
    const targetLeft = parseDecimal(request.targetLeft, "targetLeft", {
      positive: true,
    });
    if (!targetLeft.ok) return targetLeft;
    const result = formatFiniteNumber(
      (right.value / left.value) * targetLeft.value,
    );
    return result.ok
      ? {
          ok: true,
          value: { mode: "ratio", operation, result: result.value },
        }
      : result;
  }

  return failure(
    "UNSUPPORTED_VALUE",
    "Choose a supported ratio operation.",
    "operation",
  );
}

function average(request: UnknownRecord): ToolExecutionResult<AverageResult> {
  if (request.operation !== "arithmetic-mean") {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a supported average operation.",
      "operation",
    );
  }
  if (!Array.isArray(request.values) || request.values.length === 0) {
    return failure("EMPTY_INPUT", "Enter at least one value.", "values");
  }
  if (request.values.length > maximumAverageValueCount) {
    return failure(
      "LIMIT_EXCEEDED",
      `Averages cannot contain more than ${maximumAverageValueCount} values.`,
      "values",
    );
  }

  let sum = 0;
  let correction = 0;
  for (const [index, candidate] of request.values.entries()) {
    const parsed = parseDecimal(candidate, `values[${index}]`);
    if (!parsed.ok) return parsed;
    const next = sum + parsed.value;
    if (!Number.isFinite(next)) {
      return failure(
        "LIMIT_EXCEEDED",
        "The running sum is too large.",
        `values[${index}]`,
      );
    }
    correction +=
      Math.abs(sum) >= Math.abs(parsed.value)
        ? sum - next + parsed.value
        : parsed.value - next + sum;
    if (!Number.isFinite(correction)) {
      return failure(
        "LIMIT_EXCEEDED",
        "The running sum is too large.",
        `values[${index}]`,
      );
    }
    sum = next;
  }

  const correctedSum = sum + correction;
  if (!Number.isFinite(correctedSum)) {
    return failure("LIMIT_EXCEEDED", "The sum is too large.", "result");
  }
  const formattedSum = formatFiniteNumber(correctedSum, "sum");
  if (!formattedSum.ok) return formattedSum;
  const formattedMean = formatFiniteNumber(
    correctedSum / request.values.length,
    "mean",
  );
  if (!formattedMean.ok) return formattedMean;
  return {
    ok: true,
    value: {
      mode: "average",
      operation: "arithmetic-mean",
      count: request.values.length.toString(),
      sum: formattedSum.value,
      mean: formattedMean.value,
    },
  };
}

function factorial(n: number): bigint {
  let result = 1n;
  for (let value = 2n; value <= BigInt(n); value += 1n) result *= value;
  return result;
}

function permutation(n: number, r: number): bigint {
  let result = 1n;
  for (let index = 0; index < r; index += 1) {
    result *= BigInt(n - index);
  }
  return result;
}

function combination(n: number, r: number): bigint {
  const count = Math.min(r, n - r);
  let result = 1n;
  for (let index = 1; index <= count; index += 1) {
    result = (result * BigInt(n - count + index)) / BigInt(index);
  }
  return result;
}

function combinatorics(
  request: UnknownRecord,
): ToolExecutionResult<CombinatoricsResult> {
  const operation = request.operation;
  if (
    operation !== "factorial" &&
    operation !== "permutation" &&
    operation !== "combination"
  ) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a supported combinatorics operation.",
      "operation",
    );
  }

  const n = parseCombinatoricsInteger(request.n, "n");
  if (!n.ok) return n;
  let result: bigint;
  if (operation === "factorial") {
    result = factorial(n.value);
  } else {
    const r = parseCombinatoricsInteger(request.r, "r");
    if (!r.ok) return r;
    if (r.value > n.value) {
      return failure(
        "INVALID_INPUT",
        "The selected count cannot exceed the total count.",
        "r",
      );
    }
    result =
      operation === "permutation"
        ? permutation(n.value, r.value)
        : combination(n.value, r.value);
  }

  return {
    ok: true,
    value: {
      mode: "combinatorics",
      operation,
      result: result.toString(),
    },
  };
}

export function calculateMath(
  request: MathCalculatorRequest,
): ToolExecutionResult<MathCalculatorResult> {
  if (!isRecord(request)) {
    return failure("INVALID_INPUT", "Enter a calculation request.", "request");
  }

  switch (request.mode) {
    case "percentage":
      return percentage(request);
    case "ratio":
      return ratio(request);
    case "average":
      return average(request);
    case "combinatorics":
      return combinatorics(request);
    default:
      return failure(
        "UNSUPPORTED_VALUE",
        "Choose a supported calculation mode.",
        "mode",
      );
  }
}
