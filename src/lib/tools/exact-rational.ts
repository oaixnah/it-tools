export interface Rational {
  numerator: bigint;
  denominator: bigint;
}

export type ExactDecimalParseResult =
  { ok: true; value: Rational } | { ok: false; reason: "invalid" | "exponent" };

const decimalPattern =
  /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?$/iu;

export function createRational(numerator: bigint, denominator = 1n): Rational {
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

export function addRational(left: Rational, right: Rational): Rational {
  return createRational(
    left.numerator * right.denominator + right.numerator * left.denominator,
    left.denominator * right.denominator,
  );
}

export function subtractRational(left: Rational, right: Rational): Rational {
  return createRational(
    left.numerator * right.denominator - right.numerator * left.denominator,
    left.denominator * right.denominator,
  );
}

export function multiplyRational(left: Rational, right: Rational): Rational {
  return createRational(
    left.numerator * right.numerator,
    left.denominator * right.denominator,
  );
}

export function divideRational(left: Rational, right: Rational): Rational {
  return createRational(
    left.numerator * right.denominator,
    left.denominator * right.numerator,
  );
}

export function parseExactDecimal(
  value: string,
  maximumExponent: number,
): ExactDecimalParseResult {
  const match = decimalPattern.exec(value);
  if (!match) return { ok: false, reason: "invalid" };

  const exponent = BigInt(match[5] ?? "0");
  if (
    exponent > BigInt(maximumExponent) ||
    exponent < BigInt(-maximumExponent)
  ) {
    return { ok: false, reason: "exponent" };
  }

  const integerDigits = match[2] ?? "0";
  const fractionDigits = match[3] ?? match[4] ?? "";
  let numerator = BigInt(`${integerDigits}${fractionDigits}`);
  if (match[1] === "-") numerator = -numerator;

  const scale = fractionDigits.length - Number(exponent);
  return {
    ok: true,
    value:
      scale >= 0
        ? createRational(numerator, 10n ** BigInt(scale))
        : createRational(numerator * 10n ** BigInt(-scale)),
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

export function formatRational(
  value: Rational,
  significantDigits: number,
): string {
  if (!Number.isInteger(significantDigits) || significantDigits < 1) {
    throw new RangeError("Significant digits must be a positive integer.");
  }
  if (value.numerator === 0n) return "0";

  const negative = value.numerator < 0n;
  const numerator = negative ? -value.numerator : value.numerator;
  let exponent = adjustedDecimalExponent(value);
  const scale = significantDigits - 1 - exponent;
  const scaledNumerator =
    scale >= 0 ? numerator * 10n ** BigInt(scale) : numerator;
  const scaledDenominator =
    scale >= 0 ? value.denominator : value.denominator * 10n ** BigInt(-scale);
  let rounded = scaledNumerator / scaledDenominator;
  const remainder = scaledNumerator % scaledDenominator;
  if (remainder * 2n >= scaledDenominator) rounded += 1n;

  const overflow = 10n ** BigInt(significantDigits);
  if (rounded >= overflow) {
    rounded /= 10n;
    exponent += 1;
  }

  const digits = rounded.toString().padStart(significantDigits, "0");
  let formatted: string;
  if (exponent < -6 || exponent >= significantDigits) {
    const fraction = digits.slice(1).replace(/0+$/u, "");
    const coefficient = fraction ? `${digits[0]}.${fraction}` : digits[0]!;
    formatted = `${coefficient}e${exponent >= 0 ? "+" : ""}${exponent}`;
  } else {
    const decimalPosition = exponent + 1;
    if (decimalPosition >= significantDigits) {
      formatted = `${digits}${"0".repeat(decimalPosition - significantDigits)}`;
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
