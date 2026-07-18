import { describe, expect, it } from "vitest";

import type { OtpAlgorithm, OtpConfig } from "./types";
import {
  buildOtpAuthUri,
  decodeBase32,
  encodeBase32,
  generateOtp,
  generateOtpSecret,
  parseOtpAuthUri,
  verifyOtp,
} from "./transform";

const hotpConfig: OtpConfig = {
  mode: "hotp",
  secret: encodeBase32(new TextEncoder().encode("12345678901234567890")),
  algorithm: "SHA-1",
  digits: 6,
  issuer: "Example",
  account: "alice@example.com",
  period: 30,
  counter: "0",
};

describe("OTP transformation", () => {
  it.each([
    [0, "755224"],
    [1, "287082"],
    [2, "359152"],
    [3, "969429"],
    [4, "338314"],
    [5, "254676"],
    [6, "287922"],
    [7, "162583"],
    [8, "399871"],
    [9, "520489"],
  ])("matches RFC 4226 HOTP counter %i", async (counter, code) => {
    await expect(
      generateOtp({ ...hotpConfig, counter: String(counter) }),
    ).resolves.toMatchObject({ ok: true, value: { code } });
  });

  it.each([
    [59, "SHA-1", "94287082"],
    [59, "SHA-256", "46119246"],
    [59, "SHA-512", "90693936"],
    [1_111_111_109, "SHA-1", "07081804"],
    [1_111_111_109, "SHA-256", "68084774"],
    [1_111_111_109, "SHA-512", "25091201"],
    [2_000_000_000, "SHA-1", "69279037"],
    [2_000_000_000, "SHA-256", "90698825"],
    [2_000_000_000, "SHA-512", "38618901"],
  ] as const)(
    "matches RFC 6238 at %i seconds using %s",
    async (seconds, algorithm, code) => {
      const secrets: Record<OtpAlgorithm, string> = {
        "SHA-1": "12345678901234567890",
        "SHA-256": "12345678901234567890123456789012",
        "SHA-512":
          "1234567890123456789012345678901234567890123456789012345678901234",
      };
      const result = await generateOtp(
        {
          ...hotpConfig,
          mode: "totp",
          algorithm,
          digits: 8,
          secret: encodeBase32(new TextEncoder().encode(secrets[algorithm])),
        },
        seconds * 1000,
      );
      expect(result).toMatchObject({ ok: true, value: { code } });
    },
  );

  it("normalizes Base32 whitespace, casing, and correct padding", () => {
    const decoded = decodeBase32("mzxw 6===");
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(Array.from(decoded.value)).toEqual(
        Array.from(new TextEncoder().encode("foo")),
      );
      expect(encodeBase32(decoded.value)).toBe("MZXW6");
    }
  });

  it.each(["", "MZXW6=", "MZXW7===", "A", "MZXW6!", "===="])(
    "rejects malformed Base32 %j",
    (secret) => {
      expect(decodeBase32(secret)).toMatchObject({
        ok: false,
        error: { path: "secret" },
      });
    },
  );

  it("rejects decoded secrets larger than 128 bytes", () => {
    expect(encodeBase32(new Uint8Array(129))).toBeTruthy();
    expect(decodeBase32(encodeBase32(new Uint8Array(129)))).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "secret" },
    });
  });

  it("verifies TOTP drift and HOTP look-ahead without advancing state", async () => {
    const totp = { ...hotpConfig, mode: "totp" as const };
    const previous = await generateOtp(totp, 29_000);
    expect(previous.ok).toBe(true);
    if (!previous.ok) return;
    await expect(
      verifyOtp(totp, previous.value.code, 1, 31_000),
    ).resolves.toEqual({
      ok: true,
      value: { matches: true, matchedCounter: "0", offset: -1 },
    });

    const ahead = await generateOtp({ ...hotpConfig, counter: "4" });
    expect(ahead.ok).toBe(true);
    if (!ahead.ok) return;
    await expect(verifyOtp(hotpConfig, ahead.value.code, 4)).resolves.toEqual({
      ok: true,
      value: { matches: true, matchedCounter: "4", offset: 4 },
    });
    expect(hotpConfig.counter).toBe("0");
  });

  it("reports mismatches and validates code and window shapes", async () => {
    await expect(verifyOtp(hotpConfig, "000000", 0)).resolves.toMatchObject({
      ok: true,
      value: { matches: false },
    });
    await expect(verifyOtp(hotpConfig, "123", 0)).resolves.toMatchObject({
      ok: false,
      error: { path: "code" },
    });
    await expect(verifyOtp(hotpConfig, "000000", 11)).resolves.toMatchObject({
      ok: false,
      error: { path: "window" },
    });
  });

  it("round-trips Unicode URI labels and normalizes standard parameters", () => {
    const built = buildOtpAuthUri({
      ...hotpConfig,
      mode: "totp",
      issuer: "示例 服务",
      account: "张三+dev@example.com",
      algorithm: "SHA-256",
      digits: 8,
      period: 45,
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(parseOtpAuthUri(built.value)).toEqual({
      ok: true,
      value: {
        config: expect.objectContaining({
          mode: "totp",
          issuer: "示例 服务",
          account: "张三+dev@example.com",
          algorithm: "SHA-256",
          digits: 8,
          period: 45,
          counter: "0",
        }),
        warnings: [],
      },
    });
  });

  it("uses query issuer on conflicts and warns about unknown parameters", () => {
    const uri =
      "otpauth://totp/Label%3Aalice?secret=JBSWY3DPEHPK3PXP&issuer=Query&image=x";
    expect(parseOtpAuthUri(uri)).toMatchObject({
      ok: true,
      value: {
        config: { issuer: "Query", account: "alice" },
        warnings: [
          expect.stringContaining("differs"),
          expect.stringContaining("image"),
        ],
      },
    });
  });

  it.each([
    ["https://totp/alice?secret=JBSWY3DPEHPK3PXP", "uri"],
    ["otpauth://steam/alice?secret=JBSWY3DPEHPK3PXP", "mode"],
    ["otpauth://totp/alice?secret=A&secret=B", "secret"],
    ["otpauth://hotp/alice?secret=JBSWY3DPEHPK3PXP", "counter"],
    [
      "otpauth://hotp/alice?secret=JBSWY3DPEHPK3PXP&counter=18446744073709551616",
      "counter",
    ],
    ["otpauth://totp/alice?secret=JBSWY3DPEHPK3PXP&counter=1", "counter"],
  ])("rejects invalid URI inputs", (uri, path) => {
    expect(parseOtpAuthUri(uri)).toMatchObject({
      ok: false,
      error: { path },
    });
  });

  it("generates algorithm-sized secrets and fails closed without randomness", () => {
    const lengths: Record<OtpAlgorithm, number> = {
      "SHA-1": 20,
      "SHA-256": 32,
      "SHA-512": 64,
    };
    for (const [algorithm, length] of Object.entries(lengths) as [
      OtpAlgorithm,
      number,
    ][]) {
      const result = generateOtpSecret(algorithm, {
        getRandomValues: (bytes) => {
          bytes.fill(7);
          return bytes;
        },
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        const decoded = decodeBase32(result.value);
        expect(decoded.ok && decoded.value).toHaveLength(length);
      }
    }
    expect(generateOtpSecret("SHA-1", { getRandomValues: null })).toMatchObject(
      { ok: false, error: { path: "crypto" } },
    );
  });

  it("fails closed when Web Crypto is unavailable", async () => {
    await expect(
      generateOtp(hotpConfig, Date.now(), { subtle: null }),
    ).resolves.toMatchObject({
      ok: false,
      error: { path: "crypto" },
    });
  });

  it("validates runtime algorithm, time, and counter boundaries", async () => {
    expect(
      generateOtpSecret("SHA-384" as OtpAlgorithm, {
        getRandomValues: (bytes) => bytes,
      }),
    ).toMatchObject({ ok: false, error: { path: "algorithm" } });
    await expect(
      verifyOtp({ ...hotpConfig, mode: "totp" }, "000000", 0, Number.NaN),
    ).resolves.toMatchObject({ ok: false, error: { path: "time" } });
    await expect(
      generateOtp({ ...hotpConfig, mode: "totp" }, 1e30),
    ).resolves.toMatchObject({ ok: false, error: { path: "counter" } });
  });
});
