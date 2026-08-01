import type { ToolExecutionResult } from "@/lib/tools/types";

import {
  inspectGeneratedBarcodeSvg,
  validateBarcodeAppearance,
} from "./transform";
import type {
  GeneratedRetailBarcode,
  RetailBarcodeRequest,
  RetailBarcodeSymbology,
} from "./types";
import { retailBarcodeSymbologies } from "./types";

const digitsPattern = /^\d+$/u;
const retailLengths = {
  ean13: { payload: 12, complete: 13 },
  ean8: { payload: 7, complete: 8 },
  upca: { payload: 11, complete: 12 },
} as const;

export interface RetailBarcodeSvgRenderer {
  render(
    symbology: RetailBarcodeSymbology,
    request: RetailBarcodeRequest,
  ): string;
}

function failure<Output = never>(
  code:
    "EMPTY_INPUT" | "INVALID_INPUT" | "UNSUPPORTED_VALUE" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

export function calculateRetailCheckDigit(payload: string) {
  let sum = 0;
  for (
    let index = payload.length - 1, position = 0;
    index >= 0;
    index--, position++
  )
    sum += Number(payload[index]) * (position % 2 === 0 ? 3 : 1);
  return String((10 - (sum % 10)) % 10);
}

export function normalizeRetailBarcodeRequest(
  request: RetailBarcodeRequest,
): ToolExecutionResult<{
  request: RetailBarcodeRequest;
  checkDigitSource: "calculated" | "validated";
}> {
  if (!request || typeof request !== "object")
    return failure("INVALID_INPUT", "Barcode request is invalid.", "input");
  if (request.version !== 1)
    return failure(
      "UNSUPPORTED_VALUE",
      "Only retail barcode request version 1 is supported.",
      "version",
    );
  if (!retailBarcodeSymbologies.includes(request.symbology))
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose EAN-13, EAN-8, or UPC-A.",
      "symbology",
    );
  if (typeof request.text !== "string")
    return failure(
      "INVALID_INPUT",
      "Retail barcode value must be text.",
      "text",
    );
  if (!request.text)
    return failure("EMPTY_INPUT", "Enter a retail barcode value.", "text");
  if (!digitsPattern.test(request.text))
    return failure(
      "INVALID_INPUT",
      "Retail barcode values must contain ASCII digits only.",
      "text",
    );
  const lengths = retailLengths[request.symbology];
  if (
    request.text.length !== lengths.payload &&
    request.text.length !== lengths.complete
  )
    return failure(
      "INVALID_INPUT",
      `${request.symbology.toUpperCase()} requires ${lengths.payload} digits without a check digit or ${lengths.complete} digits with one.`,
      "text",
    );
  const payload = request.text.slice(0, lengths.payload);
  const checkDigit = calculateRetailCheckDigit(payload);
  const checkDigitSource =
    request.text.length === lengths.payload ? "calculated" : "validated";
  if (
    checkDigitSource === "validated" &&
    request.text[lengths.complete - 1] !== checkDigit
  )
    return failure(
      "INVALID_INPUT",
      "The supplied retail barcode check digit is invalid.",
      "text",
    );
  const appearance = validateBarcodeAppearance(request);
  if (!appearance.ok) return appearance;
  return {
    ok: true,
    value: {
      request: { ...request, text: `${payload}${checkDigit}` },
      checkDigitSource,
    },
  };
}

export function generateRetailBarcode(
  request: RetailBarcodeRequest,
  renderer: RetailBarcodeSvgRenderer,
): ToolExecutionResult<GeneratedRetailBarcode> {
  const normalized = normalizeRetailBarcodeRequest(request);
  if (!normalized.ok) return normalized;
  let svg: string;
  try {
    svg = renderer.render(
      normalized.value.request.symbology,
      normalized.value.request,
    );
  } catch {
    return failure(
      "INVALID_INPUT",
      "The selected retail barcode standard could not encode this value.",
      "text",
    );
  }
  const inspected = inspectGeneratedBarcodeSvg(svg);
  if (!inspected.ok) return inspected;
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      symbology: normalized.value.request.symbology,
      text: normalized.value.request.text,
      normalizedText: normalized.value.request.text,
      checkDigitSource: normalized.value.checkDigitSource,
      svg,
      width: inspected.value.width,
      height: inspected.value.height,
      svgBytes: inspected.value.bytes,
      svgFileName: "retail-barcode.svg",
      pngFileName: "retail-barcode.png",
    },
  };
}
