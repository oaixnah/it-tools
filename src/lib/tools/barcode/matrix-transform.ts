import type { ToolExecutionResult } from "@/lib/tools/types";

import {
  inspectGeneratedBarcodeSvg,
  maximumBarcodeInputBytes,
  validateBarcodeAppearance,
} from "./transform";
import type {
  GeneratedMatrixBarcode,
  MatrixBarcodeRequest,
  MatrixBarcodeSymbology,
} from "./types";
import { matrixBarcodeSymbologies } from "./types";

export const maximumMatrixBarcodeInputBytes = 1_500;

export interface MatrixBarcodeSvgRenderer {
  render(
    symbology: MatrixBarcodeSymbology,
    request: MatrixBarcodeRequest,
  ): string;
}

function failure<Output = never>(
  code:
    "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "UNSUPPORTED_VALUE",
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function hasUnpairedSurrogate(value: string) {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next < 0xdc00 || next > 0xdfff) return true;
      index++;
    } else if (code >= 0xdc00 && code <= 0xdfff) return true;
  }
  return false;
}

export function validateMatrixBarcodeRequest(
  request: MatrixBarcodeRequest,
): ToolExecutionResult<{ request: MatrixBarcodeRequest; utf8Bytes: number }> {
  if (!request || typeof request !== "object")
    return failure("INVALID_INPUT", "Barcode request is invalid.", "input");
  if (request.version !== 1)
    return failure(
      "UNSUPPORTED_VALUE",
      "Only matrix barcode request version 1 is supported.",
      "version",
    );
  if (!matrixBarcodeSymbologies.includes(request.symbology))
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose Data Matrix or PDF417.",
      "symbology",
    );
  if (typeof request.text !== "string")
    return failure(
      "INVALID_INPUT",
      "Matrix barcode value must be text.",
      "text",
    );
  if (!request.text)
    return failure("EMPTY_INPUT", "Enter a matrix barcode value.", "text");
  if (request.text.includes("\0"))
    return failure(
      "INVALID_INPUT",
      "Matrix barcode text must not contain NUL.",
      "text",
    );
  if (hasUnpairedSurrogate(request.text))
    return failure(
      "INVALID_INPUT",
      "Matrix barcode text must contain valid Unicode scalar values.",
      "text",
    );
  const utf8Bytes = new TextEncoder().encode(request.text).byteLength;
  if (
    utf8Bytes > maximumMatrixBarcodeInputBytes ||
    utf8Bytes > maximumBarcodeInputBytes
  )
    return failure(
      "LIMIT_EXCEEDED",
      `Matrix barcode text must not exceed ${maximumMatrixBarcodeInputBytes} UTF-8 bytes.`,
      "text",
    );
  const appearance = validateBarcodeAppearance(request);
  if (!appearance.ok) return appearance;
  return { ok: true, value: { request, utf8Bytes } };
}

export function generateMatrixBarcode(
  request: MatrixBarcodeRequest,
  renderer: MatrixBarcodeSvgRenderer,
): ToolExecutionResult<GeneratedMatrixBarcode> {
  const validated = validateMatrixBarcodeRequest(request);
  if (!validated.ok) return validated;
  let svg: string;
  try {
    svg = renderer.render(request.symbology, request);
  } catch {
    return failure(
      "INVALID_INPUT",
      "The selected matrix barcode standard could not encode this text.",
      "text",
    );
  }
  const inspected = inspectGeneratedBarcodeSvg(svg);
  if (!inspected.ok) return inspected;
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      symbology: request.symbology,
      text: request.text,
      utf8Bytes: validated.value.utf8Bytes,
      svg,
      width: inspected.value.width,
      height: inspected.value.height,
      svgBytes: inspected.value.bytes,
      svgFileName: "matrix-barcode.svg",
      pngFileName: "matrix-barcode.png",
    },
  };
}
