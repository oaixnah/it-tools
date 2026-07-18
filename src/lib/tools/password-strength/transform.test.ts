import { describe, expect, it } from "vitest";

import { analyzePasswordStrength } from "./transform";
import { passwordStrengthMaximumLength } from "./types";

function analyze(password: string) {
  const result = analyzePasswordStrength({ password });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("password strength analysis", () => {
  it("orders common and patterned passwords below a strong random password", () => {
    const common = analyze("password");
    const keyboard = analyze("zxcvbnm,");
    const repeated = analyze("abcabcabcabc");
    const strong = analyze("Q7!vN2#kR9@xT4$mP8&zL6");

    expect(common.score).toBeLessThanOrEqual(1);
    expect(keyboard.score).toBeLessThanOrEqual(2);
    expect(repeated.score).toBeLessThanOrEqual(2);
    expect(strong.score).toBeGreaterThan(common.score);
    expect(strong.guesses).toBeGreaterThan(common.guesses);
    expect(keyboard.patterns.some(({ kind }) => kind === "spatial")).toBe(true);
    expect(repeated.patterns.some(({ kind }) => kind === "repeat")).toBe(true);
  });

  it("recognizes a multi-word passphrase and reports all four scenarios", () => {
    const result = analyze("harbor cactus lantern velvet orbit maple");

    expect(result.score).toBeGreaterThanOrEqual(3);
    expect(result.entropyBits).toBeGreaterThan(0);
    expect(Object.keys(result.crackTimesSeconds)).toEqual([
      "online-throttled",
      "online-unthrottled",
      "offline-slow",
      "offline-fast",
    ]);
  });

  it("accepts Unicode and the exact maximum input length", () => {
    expect(analyze("蓝色-河流-火箭-月亮-安全").score).toBeGreaterThanOrEqual(0);
    expect(
      analyze("x".repeat(passwordStrengthMaximumLength)).score,
    ).toBeGreaterThanOrEqual(0);
  });

  it("rejects empty and over-limit input", () => {
    expect(analyzePasswordStrength({ password: "" })).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "password" },
    });
    expect(
      analyzePasswordStrength({
        password: "x".repeat(passwordStrengthMaximumLength + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "password" },
    });
  });

  it("never returns the password or matched fragments", () => {
    const password = "UNIQUE_SECRET_MARKER_password123";
    const serialized = JSON.stringify(analyze(password));

    expect(serialized).not.toContain(password);
    expect(serialized).not.toContain("UNIQUE_SECRET_MARKER");
    expect(serialized).not.toContain("password123");
    expect(serialized).not.toContain("token");
  });
});
