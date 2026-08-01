import { describe, expect, it, vi } from "vitest";

import type { PhoneQrGenerationInput } from "./phone-types";
import {
  generatePhoneQrCode,
  maximumE164Digits,
  maximumPhoneInputCharacters,
  minimumE164Digits,
  normalizeGlobalPhoneNumber,
  serializePhoneTel,
} from "./phone-transform";
import { defaultQrCodeOptions } from "./transform";
import type { QrCodeRenderer } from "./types";

function input(
  overrides: Partial<PhoneQrGenerationInput> = {},
): PhoneQrGenerationInput {
  return {
    version: 1,
    phoneNumber: "+44 20 7946 0958",
    ...defaultQrCodeOptions,
    ...overrides,
  };
}

function renderer(): QrCodeRenderer & {
  inspect: ReturnType<typeof vi.fn>;
  renderSvg: ReturnType<typeof vi.fn>;
  renderPngDataUrl: ReturnType<typeof vi.fn>;
} {
  return {
    inspect: vi.fn(() => ({ version: 2, moduleCount: 25 })),
    renderSvg: vi.fn(async () => "<svg>phone</svg>"),
    renderPngDataUrl: vi.fn(async () => "data:image/png;base64,cGhvbmU="),
  };
}

describe("Phone QR tel payloads", () => {
  it.each([
    ["+44 20 7946 0958", "+442079460958"],
    ["+(1) 415-555-2671", "+14155552671"],
    ["+81.3.1234.5678", "+81312345678"],
  ])("normalizes %s to %s", (source, expected) => {
    expect(normalizeGlobalPhoneNumber(source)).toEqual({
      ok: true,
      value: expected,
    });
    expect(serializePhoneTel(expected)).toBe(`tel:${expected}`);
  });

  it.each([
    ["", "EMPTY_INPUT"],
    ["00442079460958", "INVALID_INPUT"],
    ["+44 20 CALL ADA", "INVALID_INPUT"],
    ["+44+2079460958", "INVALID_INPUT"],
    ["+44 20 7946 0958 ext 2", "INVALID_INPUT"],
    ["+0123456789", "INVALID_INPUT"],
    [`+${"1".repeat(minimumE164Digits - 1)}`, "INVALID_INPUT"],
    [`+${"1".repeat(maximumE164Digits + 1)}`, "INVALID_INPUT"],
    ["+44\n2079460958", "INVALID_INPUT"],
    [`+${"1 ".repeat(maximumPhoneInputCharacters)}`, "LIMIT_EXCEEDED"],
    [`${" ".repeat(maximumPhoneInputCharacters)}+12345678`, "LIMIT_EXCEEDED"],
  ])("rejects unsafe or non-global number %s", (value, code) => {
    expect(normalizeGlobalPhoneNumber(value)).toMatchObject({
      ok: false,
      error: { code, path: "phoneNumber" },
    });
  });

  it("generates a canonical tel payload and QR artifact", async () => {
    const adapter = renderer();
    const result = await generatePhoneQrCode(input(), adapter);
    expect(result).toMatchObject({
      ok: true,
      value: {
        input: { phoneNumber: "+442079460958" },
        normalizedPhoneNumber: "+442079460958",
        payload: "tel:+442079460958",
        qrCode: { qrVersion: 2, moduleCount: 25 },
      },
    });
    expect(adapter.renderSvg).toHaveBeenCalledWith(
      "tel:+442079460958",
      expect.objectContaining({ errorCorrectionLevel: "M", scale: 8 }),
    );
  });

  it.each([
    [{ version: 2 }, "version", "UNSUPPORTED_VALUE"],
    [{ margin: 17 }, "margin", "INVALID_INPUT"],
    [{ foreground: "bad" }, "foreground", "INVALID_INPUT"],
  ])(
    "returns stable input and appearance errors %#",
    async (overrides, path, code) => {
      await expect(
        generatePhoneQrCode(
          input(overrides as Partial<PhoneQrGenerationInput>),
          renderer(),
        ),
      ).resolves.toMatchObject({ ok: false, error: { path, code } });
    },
  );

  it("preserves capacity and renderer errors", async () => {
    const capacity = renderer();
    capacity.inspect.mockImplementation(() => {
      throw new Error("too large");
    });
    await expect(generatePhoneQrCode(input(), capacity)).resolves.toMatchObject(
      {
        ok: false,
        error: { code: "LIMIT_EXCEEDED", path: "payload" },
      },
    );
    const failed = renderer();
    failed.renderSvg.mockRejectedValue(new Error("failed"));
    await expect(generatePhoneQrCode(input(), failed)).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "output" },
    });
  });
});
