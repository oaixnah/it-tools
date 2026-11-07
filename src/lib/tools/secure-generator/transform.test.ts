import { describe, expect, it } from "vitest";
import { effLongWordlist } from "./eff-long-wordlist";
import { calculatePassphraseEntropy, generateSecureValues } from "./transform";
import type { SecureGeneratorDependencies } from "./types";

function deterministic(seed = 0, now = 1_700_000_000_123) {
  let value = seed;
  return {
    now: () => now,
    randomBytes: (size: number) =>
      Uint8Array.from({ length: size }, () => value++ & 0xff),
  } satisfies Required<SecureGeneratorDependencies>;
}

const allCharacters = {
  lowercase: true,
  uppercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
};

describe("generateSecureValues", () => {
  it("generates RFC-compatible UUID v4 and v7 values", () => {
    const v4 = generateSecureValues(
      { kind: "uuid-v4", count: 1 },
      deterministic(),
    );
    const v7 = generateSecureValues(
      { kind: "uuid-v7", count: 1 },
      deterministic(),
    );
    expect(v4.ok && v4.value.values[0]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
    );
    expect(v7.ok && v7.value.values[0]).toMatch(
      /^018bcfe5-687b-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
    );
  });

  it("creates canonical, monotonic ULIDs within one millisecond", () => {
    const result = generateSecureValues(
      { kind: "ulid", count: 3 },
      deterministic(),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.values).toEqual([...result.value.values].sort());
    expect(result.value.values).toEqual([
      expect.stringMatching(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/u),
      expect.stringMatching(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/u),
      expect.stringMatching(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/u),
    ]);
    expect(new Set(result.value.values).size).toBe(3);
  });

  it("uses the URL-safe NanoID alphabet and requested length", () => {
    const result = generateSecureValues(
      { kind: "nanoid", count: 2, length: 21 },
      deterministic(),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.values).toHaveLength(2);
    expect(
      result.value.values.every((value) => /^[-_0-9A-Za-z]{21}$/u.test(value)),
    ).toBe(true);
  });

  it("guarantees every selected password character group", () => {
    const result = generateSecureValues(
      {
        kind: "password",
        count: 1,
        length: 20,
        characters: allCharacters,
      },
      deterministic(),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const password = result.value.values[0]!;
    expect(password).toMatch(/[a-z]/u);
    expect(password).toMatch(/[A-Z]/u);
    expect(password).toMatch(/[0-9]/u);
    expect(password).toMatch(/[!@#$%^&*()_=+[\]{};:,.?-]/u);
  });

  it("generates independent EFF-wordlist passphrases with the selected separator", () => {
    const result = generateSecureValues(
      {
        kind: "passphrase",
        count: 2,
        wordCount: 6,
        separator: "underscore",
      },
      deterministic(),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.values).toHaveLength(2);
    for (const value of result.value.values) {
      const words = value.split("_");
      expect(words).toHaveLength(6);
      expect(words.every((word) => effLongWordlist.includes(word))).toBe(true);
    }
    expect(calculatePassphraseEntropy(6)).toBeCloseTo(77.55, 2);
  });

  it("allows repeated words and rejects out-of-range 16-bit samples", () => {
    const result = generateSecureValues(
      {
        kind: "passphrase",
        count: 1,
        wordCount: 4,
        separator: "space",
      },
      {
        now: () => 0,
        randomBytes: (size) =>
          Uint8Array.from({ length: size }, (_, index) =>
            index < 2 ? 255 : 0,
          ),
      },
    );
    expect(result.ok && result.value.values[0]).toBe(
      "abacus abacus abacus abacus",
    );
  });

  it("removes ambiguous characters and rejects biased random bytes", () => {
    let calls = 0;
    const result = generateSecureValues(
      {
        kind: "random-string",
        count: 1,
        length: 12,
        characters: {
          lowercase: false,
          uppercase: true,
          numbers: false,
          symbols: false,
          excludeAmbiguous: true,
        },
      },
      {
        now: () => 0,
        randomBytes: (size) => {
          calls += 1;
          return Uint8Array.from({ length: size }, (_, index) =>
            index === 0 ? 255 : 0,
          );
        },
      },
    );
    expect(result.ok).toBe(true);
    expect(result.ok && result.value.values[0]).toBe("A".repeat(12));
    expect(calls).toBeGreaterThan(0);
  });

  it("encodes tokens, API secrets, and CSP nonces", () => {
    const hex = generateSecureValues(
      { kind: "token", count: 1, byteLength: 16, encoding: "hex" },
      deterministic(),
    );
    const base64url = generateSecureValues(
      { kind: "token", count: 1, byteLength: 16, encoding: "base64url" },
      deterministic(),
    );
    const secret = generateSecureValues(
      { kind: "api-secret", count: 1 },
      deterministic(),
    );
    const nonce = generateSecureValues(
      { kind: "csp-nonce", count: 1 },
      deterministic(),
    );
    expect(hex.ok && hex.value.values[0]).toMatch(/^[0-9a-f]{32}$/u);
    expect(base64url.ok && base64url.value.values[0]).toMatch(
      /^[A-Za-z0-9_-]{22}$/u,
    );
    expect(secret.ok && secret.value.values[0]).toMatch(
      /^api_[A-Za-z0-9_-]{43}$/u,
    );
    expect(nonce.ok && nonce.value.values[0]).toMatch(/^[A-Za-z0-9+/]{22}==$/u);
  });

  it("validates counts, lengths, character groups, and total output", () => {
    expect(generateSecureValues({ kind: "uuid-v4", count: 0 })).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "count" },
    });
    expect(
      generateSecureValues({ kind: "nanoid", count: 1, length: 129 }),
    ).toMatchObject({ ok: false, error: { path: "length" } });
    expect(
      generateSecureValues({
        kind: "random-string",
        count: 1,
        length: 10,
        characters: {
          lowercase: false,
          uppercase: false,
          numbers: false,
          symbols: false,
          excludeAmbiguous: false,
        },
      }),
    ).toMatchObject({ ok: false, error: { path: "characters" } });
    expect(
      generateSecureValues({
        kind: "passphrase",
        count: 1,
        wordCount: 3,
        separator: "space",
      }),
    ).toMatchObject({ ok: false, error: { path: "wordCount" } });
    expect(
      generateSecureValues({
        kind: "passphrase",
        count: 1,
        wordCount: 6,
        separator: "comma" as "space",
      }),
    ).toMatchObject({ ok: false, error: { path: "separator" } });
    expect(
      generateSecureValues({
        kind: "random-string",
        count: 100,
        length: 1_024,
        characters: allCharacters,
      }),
    ).toMatchObject({ ok: true });
  });

  it("fails closed when no valid secure random source exists", () => {
    const result = generateSecureValues(
      { kind: "uuid-v4", count: 1 },
      { randomBytes: () => new Uint8Array(0) },
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "randomSource" },
    });
  });
});
