import { describe, expect, it, vi } from "vitest";

import { bwipLinearBarcodeRenderer } from "./render";
import {
  defaultBarcodeAppearance,
  generateLinearBarcode,
  maximumBarcodeDimension,
  maximumBarcodeSvgBytes,
  maximumLinearBarcodeInputBytes,
  validateLinearBarcodeRequest,
} from "./transform";
import type { LinearBarcodeRequest } from "./types";

function request(
  overrides: Partial<LinearBarcodeRequest> = {},
): LinearBarcodeRequest {
  return {
    version: 1,
    symbology: "code128",
    text: "ORDER-1234",
    ...defaultBarcodeAppearance,
    ...overrides,
  };
}

describe("linear barcode generation", () => {
  it.each([
    ["code128", "Order 123 / A"],
    ["code39", "ORDER-123 / A"],
  ] as const)(
    "renders real %s SVG with stable dimensions",
    (symbology, text) => {
      const result = generateLinearBarcode(
        request({ symbology, text }),
        bwipLinearBarcodeRenderer,
      );
      expect(result).toMatchObject({
        ok: true,
        value: {
          schemaVersion: 1,
          symbology,
          text,
          svgFileName: "linear-barcode.svg",
          pngFileName: "linear-barcode.png",
        },
      });
      if (!result.ok) throw new Error("Expected barcode output");
      expect(result.value.svg).toMatch(/^<svg[^>]+viewBox="0 0 \d+ \d+"/u);
      expect(result.value.width).toBeGreaterThan(0);
      expect(result.value.height).toBeGreaterThan(0);
    },
  );

  it.each([
    [{ text: "" }, "text", "EMPTY_INPUT"],
    [{ version: 2 }, "version", "UNSUPPORTED_VALUE"],
    [{ symbology: "unknown" }, "symbology", "UNSUPPORTED_VALUE"],
    [{ text: "line\nfeed" }, "text", "INVALID_INPUT"],
    [{ text: "é" }, "text", "INVALID_INPUT"],
    [{ symbology: "code39", text: "lowercase" }, "text", "INVALID_INPUT"],
    [
      { text: "A".repeat(maximumLinearBarcodeInputBytes + 1) },
      "text",
      "LIMIT_EXCEEDED",
    ],
    [{ scale: 0 }, "scale", "INVALID_INPUT"],
    [{ scale: 7 }, "scale", "INVALID_INPUT"],
    [{ padding: -1 }, "padding", "INVALID_INPUT"],
    [{ padding: 33 }, "padding", "INVALID_INPUT"],
    [{ foreground: "black" }, "foreground", "INVALID_INPUT"],
    [{ background: "#000000" }, "background", "INVALID_INPUT"],
  ])("rejects invalid request %#", (overrides, path, code) => {
    expect(
      validateLinearBarcodeRequest(
        request(overrides as Partial<LinearBarcodeRequest>),
      ),
    ).toMatchObject({ ok: false, error: { path, code } });
  });

  it("accepts exact Code 128 and Code 39 boundaries", () => {
    expect(
      validateLinearBarcodeRequest(
        request({ text: "A".repeat(maximumLinearBarcodeInputBytes) }),
      ),
    ).toMatchObject({ ok: true });
    expect(
      validateLinearBarcodeRequest(
        request({ symbology: "code39", text: "AZ09 -. $/+%" }),
      ),
    ).toMatchObject({ ok: true });
  });

  it("fails closed on renderer, unsafe SVG, output, and dimensions", () => {
    const throwing = {
      render: vi.fn(() => {
        throw new Error("bad");
      }),
    };
    expect(generateLinearBarcode(request(), throwing)).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "text" },
    });
    expect(
      generateLinearBarcode(request(), {
        render: () => '<svg viewBox="0 0 10 10"><script/></svg>',
      }),
    ).toMatchObject({ ok: false, error: { path: "output" } });
    expect(
      generateLinearBarcode(request(), {
        render: () =>
          `<svg viewBox="0 0 10 10">${"x".repeat(maximumBarcodeSvgBytes)}</svg>`,
      }),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    expect(
      generateLinearBarcode(request(), {
        render: () =>
          `<svg viewBox="0 0 ${maximumBarcodeDimension + 1} 10"></svg>`,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "dimensions" },
    });
  });
});
