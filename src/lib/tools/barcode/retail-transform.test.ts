import { describe, expect, it } from "vitest";

import { bwipRetailBarcodeRenderer } from "./render";
import {
  calculateRetailCheckDigit,
  generateRetailBarcode,
  normalizeRetailBarcodeRequest,
} from "./retail-transform";
import { defaultBarcodeAppearance } from "./transform";
import type { RetailBarcodeRequest } from "./types";

function request(
  symbology: RetailBarcodeRequest["symbology"],
  text: string,
): RetailBarcodeRequest {
  return {
    version: 1,
    symbology,
    text,
    ...defaultBarcodeAppearance,
  };
}

describe("retail barcode generation", () => {
  it.each([
    ["ean13", "400638133393", "4006381333931"],
    ["ean8", "5512345", "55123457"],
    ["upca", "03600029145", "036000291452"],
  ] as const)(
    "calculates a missing %s check digit and renders the normalized value",
    (symbology, source, normalizedText) => {
      const result = generateRetailBarcode(
        request(symbology, source),
        bwipRetailBarcodeRenderer,
      );
      expect(result).toMatchObject({
        ok: true,
        value: {
          symbology,
          text: normalizedText,
          normalizedText,
          checkDigitSource: "calculated",
          svgFileName: "retail-barcode.svg",
          pngFileName: "retail-barcode.png",
        },
      });
      if (!result.ok) throw new Error("Expected retail barcode output");
      expect(result.value.svg).toMatch(/^<svg/u);
      expect(result.value.width).toBeGreaterThan(0);
      expect(result.value.height).toBeGreaterThan(0);
    },
  );

  it("validates an explicitly supplied check digit", () => {
    expect(
      normalizeRetailBarcodeRequest(request("ean13", "4006381333931")),
    ).toMatchObject({
      ok: true,
      value: {
        request: { text: "4006381333931" },
        checkDigitSource: "validated",
      },
    });
  });

  it("uses the standard modulo-10 weighting", () => {
    expect(calculateRetailCheckDigit("400638133393")).toBe("1");
    expect(calculateRetailCheckDigit("000000000000")).toBe("0");
  });

  it.each([
    [request("ean13", ""), "EMPTY_INPUT", "text"],
    [request("ean13", "4006381333932"), "INVALID_INPUT", "text"],
    [request("ean8", "551234"), "INVALID_INPUT", "text"],
    [request("upca", "03600 29145"), "INVALID_INPUT", "text"],
    [request("ean13", " 400638133393"), "INVALID_INPUT", "text"],
    [request("ean13", "４00638133393"), "INVALID_INPUT", "text"],
    [
      { ...request("ean13", "400638133393"), scale: 0 },
      "INVALID_INPUT",
      "scale",
    ],
    [
      {
        ...request("ean13", "400638133393"),
        background: "#000000",
      },
      "INVALID_INPUT",
      "background",
    ],
  ] as const)("fails closed for invalid retail input", (input, code, path) => {
    expect(
      generateRetailBarcode(input, bwipRetailBarcodeRenderer),
    ).toMatchObject({ ok: false, error: { code, path } });
  });

  it("rejects unsafe or oversized renderer output", () => {
    expect(
      generateRetailBarcode(request("ean8", "5512345"), {
        render: () => '<svg viewBox="0 0 10 10"><script/></svg>',
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "output" },
    });
    expect(
      generateRetailBarcode(request("ean8", "5512345"), {
        render: () => '<svg viewBox="0 0 4097 10"><path/></svg>',
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "dimensions" },
    });
  });
});
