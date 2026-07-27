import { describe, expect, it } from "vitest";

import {
  addRational,
  createRational,
  divideRational,
  formatRational,
  multiplyRational,
  parseExactDecimal,
  subtractRational,
} from "./exact-rational";

describe("exact rational arithmetic", () => {
  it("reduces values, normalizes signs, and canonicalizes zero", () => {
    expect(createRational(6n, -8n)).toEqual({
      numerator: -3n,
      denominator: 4n,
    });
    expect(createRational(0n, -8n)).toEqual({
      numerator: 0n,
      denominator: 1n,
    });
  });

  it("adds, subtracts, multiplies, and divides exactly", () => {
    const oneHalf = createRational(1n, 2n);
    const oneThird = createRational(1n, 3n);

    expect(addRational(oneHalf, oneThird)).toEqual(createRational(5n, 6n));
    expect(subtractRational(oneHalf, oneThird)).toEqual(createRational(1n, 6n));
    expect(multiplyRational(oneHalf, oneThird)).toEqual(createRational(1n, 6n));
    expect(divideRational(oneHalf, oneThird)).toEqual(createRational(3n, 2n));
  });

  it("rejects zero denominators and division by zero", () => {
    expect(() => createRational(1n, 0n)).toThrow(
      "A rational denominator cannot be zero.",
    );
    expect(() =>
      divideRational(createRational(1n), createRational(0n)),
    ).toThrow("A rational denominator cannot be zero.");
  });
});

describe("exact decimal parsing", () => {
  it("parses signs, leading decimals, exponent syntax, and signed zero", () => {
    expect(parseExactDecimal("-1.25e2", 1000)).toEqual({
      ok: true,
      value: createRational(-125n),
    });
    expect(parseExactDecimal(".125", 1000)).toEqual({
      ok: true,
      value: createRational(1n, 8n),
    });
    expect(parseExactDecimal("-0.0", 1000)).toEqual({
      ok: true,
      value: createRational(0n),
    });
  });

  it("distinguishes malformed values from exponent-limit failures", () => {
    expect(parseExactDecimal("1.2.3", 1000)).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(parseExactDecimal("1e1001", 1000)).toEqual({
      ok: false,
      reason: "exponent",
    });
    expect(parseExactDecimal("1e-1001", 1000)).toEqual({
      ok: false,
      reason: "exponent",
    });
  });
});

describe("exact rational formatting", () => {
  it("rounds to twelve significant digits", () => {
    expect(
      formatRational(createRational(1_234_567_890_125n, 10n ** 12n), 12),
    ).toBe("1.23456789013");
  });

  it("keeps the fixed and scientific notation thresholds stable", () => {
    expect(formatRational(createRational(1n, 1_000_000n), 12)).toBe("0.000001");
    expect(formatRational(createRational(1n, 10_000_000n), 12)).toBe("1e-7");
    expect(formatRational(createRational(1_000_000_000_000n), 12)).toBe(
      "1e+12",
    );
  });

  it("normalizes zero and validates the precision", () => {
    expect(formatRational(createRational(0n), 12)).toBe("0");
    expect(() => formatRational(createRational(1n), 0)).toThrow(
      "Significant digits must be a positive integer.",
    );
  });
});
