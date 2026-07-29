import { describe, expect, it, vi } from "vitest";

import {
  defaultQrCodeOptions,
  generateQrCode,
  maximumQrCodeMargin,
  qrCodePngScale,
} from "./transform";
import type {
  QrCodeGenerationInput,
  QrCodeRenderer,
  QrErrorCorrectionLevel,
} from "./types";

function input(
  overrides: Partial<QrCodeGenerationInput> = {},
): QrCodeGenerationInput {
  return {
    version: 1,
    text: "Hello, QR!",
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
    renderSvg: vi.fn(async () => "<svg>qr</svg>"),
    renderPngDataUrl: vi.fn(async () => "data:image/png;base64,cXI="),
  };
}

describe("generateQrCode", () => {
  it.each(["L", "M", "Q", "H"] satisfies QrErrorCorrectionLevel[])(
    "renders ASCII with %s error correction and stable options",
    async (errorCorrectionLevel) => {
      const adapter = renderer();
      const result = await generateQrCode(
        input({
          errorCorrectionLevel,
          margin: 7,
          foreground: "#112233",
          background: "#FAFAFA",
        }),
        adapter,
      );

      expect(result).toEqual({
        ok: true,
        value: expect.objectContaining({
          svg: "<svg>qr</svg>",
          pngDataUrl: "data:image/png;base64,cXI=",
          byteLength: 10,
          qrVersion: 2,
          moduleCount: 25,
        }),
      });
      expect(adapter.inspect).toHaveBeenCalledWith(
        "Hello, QR!",
        errorCorrectionLevel,
      );
      expect(adapter.renderSvg).toHaveBeenCalledWith(
        "Hello, QR!",
        expect.objectContaining({
          errorCorrectionLevel,
          margin: 7,
          scale: qrCodePngScale,
          color: { dark: "#112233", light: "#FAFAFA" },
        }),
      );
    },
  );

  it("counts Unicode and multiline text as UTF-8 bytes", async () => {
    const result = await generateQrCode(
      input({ text: "你好\nQR" }),
      renderer(),
    );
    expect(result).toMatchObject({
      ok: true,
      value: { byteLength: 9 },
    });
  });

  it.each([
    [{ version: 2 }, "version", "UNSUPPORTED_VALUE"],
    [{ text: " \n " }, "text", "EMPTY_INPUT"],
    [{ errorCorrectionLevel: "X" }, "errorCorrectionLevel", "INVALID_INPUT"],
    [{ margin: -1 }, "margin", "INVALID_INPUT"],
    [{ margin: maximumQrCodeMargin + 1 }, "margin", "INVALID_INPUT"],
    [{ margin: 1.5 }, "margin", "INVALID_INPUT"],
    [{ foreground: "black" }, "foreground", "INVALID_INPUT"],
    [{ background: "#fff" }, "background", "INVALID_INPUT"],
    [
      { foreground: "#aabbcc", background: "#AABBCC" },
      "background",
      "INVALID_INPUT",
    ],
  ])("returns a stable field error for %#", async (overrides, path, code) => {
    const result = await generateQrCode(
      input(overrides as Partial<QrCodeGenerationInput>),
      renderer(),
    );
    expect(result).toMatchObject({ ok: false, error: { path, code } });
  });

  it("maps QR version capacity failures to the text field", async () => {
    const adapter = renderer();
    adapter.inspect.mockImplementation(() => {
      throw new Error("The amount of data is too big");
    });
    await expect(
      generateQrCode(input({ text: "x".repeat(10_000) }), adapter),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "text" },
    });
  });

  it("keeps renderer failures distinct from capacity failures", async () => {
    const adapter = renderer();
    adapter.renderSvg.mockRejectedValue(new Error("renderer failed"));
    await expect(generateQrCode(input(), adapter)).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "output" },
    });
  });
});
