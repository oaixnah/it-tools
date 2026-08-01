import { describe, expect, it } from "vitest";

import { bwipMatrixBarcodeRenderer } from "./render";
import {
  generateMatrixBarcode,
  maximumMatrixBarcodeInputBytes,
  validateMatrixBarcodeRequest,
} from "./matrix-transform";
import { defaultBarcodeAppearance } from "./transform";
import type { MatrixBarcodeRequest } from "./types";

function request(
  symbology: MatrixBarcodeRequest["symbology"],
  text: string,
): MatrixBarcodeRequest {
  return {
    version: 1,
    symbology,
    text,
    ...defaultBarcodeAppearance,
  };
}

describe("matrix barcode generation", () => {
  it.each(["datamatrix", "pdf417"] as const)(
    "renders Unicode text as %s without trimming it",
    (symbology) => {
      const text = "  本地 barcode 🚀\nline 2  ";
      const result = generateMatrixBarcode(
        request(symbology, text),
        bwipMatrixBarcodeRenderer,
      );
      expect(result).toMatchObject({
        ok: true,
        value: {
          symbology,
          text,
          utf8Bytes: new TextEncoder().encode(text).byteLength,
          svgFileName: "matrix-barcode.svg",
          pngFileName: "matrix-barcode.png",
        },
      });
      if (!result.ok) throw new Error("Expected matrix barcode output");
      expect(result.value.svg).toMatch(/^<svg/u);
    },
  );

  it("accepts the exact UTF-8 byte limit before rendering", () => {
    const text = "a".repeat(maximumMatrixBarcodeInputBytes);
    expect(validateMatrixBarcodeRequest(request("pdf417", text))).toMatchObject(
      { ok: true, value: { utf8Bytes: maximumMatrixBarcodeInputBytes } },
    );
  });

  it.each([
    [request("datamatrix", ""), "EMPTY_INPUT", "text"],
    [request("datamatrix", "nul\0byte"), "INVALID_INPUT", "text"],
    [request("datamatrix", "\ud800"), "INVALID_INPUT", "text"],
    [request("pdf417", "\udc00"), "INVALID_INPUT", "text"],
    [
      request("pdf417", "a".repeat(maximumMatrixBarcodeInputBytes + 1)),
      "LIMIT_EXCEEDED",
      "text",
    ],
    [request("datamatrix", "界".repeat(501)), "LIMIT_EXCEEDED", "text"],
    [
      { ...request("datamatrix", "valid"), padding: 33 },
      "INVALID_INPUT",
      "padding",
    ],
  ] as const)("fails closed for invalid matrix input", (input, code, path) => {
    expect(
      generateMatrixBarcode(input, bwipMatrixBarcodeRenderer),
    ).toMatchObject({ ok: false, error: { code, path } });
  });

  it("rejects unsafe renderer output and excessive dimensions", () => {
    expect(
      generateMatrixBarcode(request("datamatrix", "safe"), {
        render: () => '<svg viewBox="0 0 10 10"><foreignObject/></svg>',
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "output" },
    });
    expect(
      generateMatrixBarcode(request("pdf417", "safe"), {
        render: () => '<svg viewBox="0 0 10 5000"><path/></svg>',
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "dimensions" },
    });
  });
});
