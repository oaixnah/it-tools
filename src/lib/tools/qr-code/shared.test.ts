import { describe, expect, it } from "vitest";

import {
  foldStructuredContentLine,
  hasQrControlCharacter,
  normalizeStructuredText,
  qrFailure,
  remapQrPayloadCapacityFailure,
  structuredContentLineByteLimit,
  utf8ByteLength,
} from "./shared";

describe("structured QR content helpers", () => {
  it("detects ASCII control characters without rejecting Unicode text", () => {
    expect(hasQrControlCharacter("位置 People's Square")).toBe(false);
    expect(hasQrControlCharacter("line\nfeed")).toBe(true);
    expect(hasQrControlCharacter("nul\0byte")).toBe(true);
    expect(hasQrControlCharacter(`delete${String.fromCharCode(0x7f)}`)).toBe(
      true,
    );
  });
  it("counts UTF-8 bytes and normalizes structured text", () => {
    expect(utf8ByteLength("你好\nQR")).toBe(9);
    expect(normalizeStructuredText("  first\r\nsecond\rthird\n  ")).toBe(
      "first\nsecond\nthird",
    );
  });

  it("leaves an exact 75-byte line unfolded", () => {
    const line = "x".repeat(structuredContentLineByteLimit);
    expect(utf8ByteLength(line)).toBe(structuredContentLineByteLimit);
    expect(foldStructuredContentLine(line)).toBe(line);
  });

  it("folds ASCII and multibyte lines without exceeding physical limits", () => {
    for (const line of [
      "x".repeat(structuredContentLineByteLimit + 1),
      `DESCRIPTION:${"界".repeat(50)}`,
    ]) {
      const folded = foldStructuredContentLine(line);
      expect(folded.replace(/\r\n /gu, "")).toBe(line);
      expect(
        folded
          .split("\r\n")
          .every(
            (physicalLine) =>
              utf8ByteLength(physicalLine) <= structuredContentLineByteLimit,
          ),
      ).toBe(true);
    }
  });

  it("maps only text capacity failures to the structured payload", () => {
    expect(
      remapQrPayloadCapacityFailure(
        qrFailure("LIMIT_EXCEEDED", "too large", "text"),
      ),
    ).toEqual({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", message: "too large", path: "payload" },
    });
    expect(
      remapQrPayloadCapacityFailure(
        qrFailure("INTERNAL_ERROR", "renderer failed", "output"),
      ),
    ).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "renderer failed",
        path: "output",
      },
    });
  });
});
