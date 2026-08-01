import type { ToolExecutionResult } from "@/lib/tools/types";

import type {
  BarcodeAppearance,
  GeneratedBarcode,
  LinearBarcodeRequest,
  LinearBarcodeSymbology,
} from "./types";
import { linearBarcodeSymbologies } from "./types";

export const maximumBarcodeInputBytes = 2 * 1024;
export const maximumLinearBarcodeInputBytes = 128;
export const maximumBarcodeSvgBytes = 2 * 1024 * 1024;
export const maximumBarcodePngBytes = 8 * 1024 * 1024;
export const maximumBarcodeDimension = 4096;
export const barcodeWorkerTimeoutMs = 30_000;
export const barcodeWorkerUrl = "/workers/barcode.worker.js";
export const minimumBarcodeScale = 1;
export const maximumBarcodeScale = 6;
export const minimumBarcodePadding = 0;
export const maximumBarcodePadding = 32;

export const defaultBarcodeAppearance: BarcodeAppearance = {
  scale: 3,
  padding: 10,
  foreground: "#000000",
  background: "#FFFFFF",
  includeText: true,
};

const printableAsciiPattern = /^[\x20-\x7E]+$/u;
const code39Pattern = /^[A-Z0-9 .$/+%-]+$/u;
const colorPattern = /^#[0-9A-Fa-f]{6}$/u;
const viewBoxPattern = /\bviewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/u;

export interface LinearBarcodeSvgRenderer {
  render(
    symbology: LinearBarcodeSymbology,
    request: LinearBarcodeRequest,
  ): string;
}

function failure<Output = never>(
  code:
    | "EMPTY_INPUT"
    | "INVALID_INPUT"
    | "LIMIT_EXCEEDED"
    | "UNSUPPORTED_VALUE"
    | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function utf8Bytes(value: string) {
  return new TextEncoder().encode(value).byteLength;
}

export function validateBarcodeAppearance(
  request: BarcodeAppearance,
): ToolExecutionResult<BarcodeAppearance> {
  if (
    !Number.isInteger(request.scale) ||
    request.scale < minimumBarcodeScale ||
    request.scale > maximumBarcodeScale
  )
    return failure(
      "INVALID_INPUT",
      `Scale must be an integer from ${minimumBarcodeScale} to ${maximumBarcodeScale}.`,
      "scale",
    );
  if (
    !Number.isInteger(request.padding) ||
    request.padding < minimumBarcodePadding ||
    request.padding > maximumBarcodePadding
  )
    return failure(
      "INVALID_INPUT",
      `Padding must be an integer from ${minimumBarcodePadding} to ${maximumBarcodePadding}.`,
      "padding",
    );
  if (!colorPattern.test(request.foreground))
    return failure(
      "INVALID_INPUT",
      "Foreground must be a six-digit hexadecimal color.",
      "foreground",
    );
  if (
    !colorPattern.test(request.background) ||
    request.foreground.toLowerCase() === request.background.toLowerCase()
  )
    return failure(
      "INVALID_INPUT",
      "Background must be a different six-digit hexadecimal color.",
      "background",
    );
  if (typeof request.includeText !== "boolean")
    return failure(
      "INVALID_INPUT",
      "Human-readable text setting must be boolean.",
      "includeText",
    );
  return { ok: true, value: request };
}

export function validateLinearBarcodeRequest(
  request: LinearBarcodeRequest,
): ToolExecutionResult<LinearBarcodeRequest> {
  if (!request || typeof request !== "object")
    return failure("INVALID_INPUT", "Barcode request is invalid.", "input");
  if (request.version !== 1)
    return failure(
      "UNSUPPORTED_VALUE",
      "Only linear barcode request version 1 is supported.",
      "version",
    );
  if (!linearBarcodeSymbologies.includes(request.symbology))
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose Code 128 or Code 39.",
      "symbology",
    );
  if (typeof request.text !== "string")
    return failure("INVALID_INPUT", "Barcode value must be text.", "text");
  if (!request.text)
    return failure("EMPTY_INPUT", "Enter a barcode value.", "text");
  const bytes = utf8Bytes(request.text);
  if (bytes > maximumLinearBarcodeInputBytes)
    return failure(
      "LIMIT_EXCEEDED",
      `Linear barcode value must not exceed ${maximumLinearBarcodeInputBytes} UTF-8 bytes.`,
      "text",
    );
  if (!printableAsciiPattern.test(request.text))
    return failure(
      "INVALID_INPUT",
      "Linear barcode value must contain printable ASCII characters only.",
      "text",
    );
  if (request.symbology === "code39" && !code39Pattern.test(request.text))
    return failure(
      "INVALID_INPUT",
      "Code 39 accepts uppercase A-Z, digits, space, and -. $/+% only.",
      "text",
    );
  const appearance = validateBarcodeAppearance(request);
  if (!appearance.ok) return appearance;
  return { ok: true, value: request };
}

export function inspectGeneratedBarcodeSvg(
  svg: string,
): ToolExecutionResult<{ width: number; height: number; bytes: number }> {
  if (typeof svg !== "string" || !svg.startsWith("<svg"))
    return failure(
      "INTERNAL_ERROR",
      "Barcode renderer returned invalid SVG.",
      "output",
    );
  if (
    /<(?:script|foreignObject)\b|\bon[a-z]+\s*=|\b(?:href|src)\s*=/iu.test(svg)
  )
    return failure(
      "INTERNAL_ERROR",
      "Barcode renderer returned unsafe SVG.",
      "output",
    );
  const bytes = utf8Bytes(svg);
  if (bytes > maximumBarcodeSvgBytes)
    return failure(
      "LIMIT_EXCEEDED",
      "Generated SVG exceeds the 2 MiB output limit.",
      "output",
    );
  const viewBox = viewBoxPattern.exec(svg);
  if (!viewBox)
    return failure(
      "INTERNAL_ERROR",
      "Generated SVG does not expose valid dimensions.",
      "output",
    );
  const width = Math.ceil(Number(viewBox[1]));
  const height = Math.ceil(Number(viewBox[2]));
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 1 ||
    height < 1 ||
    width > maximumBarcodeDimension ||
    height > maximumBarcodeDimension
  )
    return failure(
      "LIMIT_EXCEEDED",
      `Generated barcode dimensions must not exceed ${maximumBarcodeDimension} pixels per side.`,
      "dimensions",
    );
  return { ok: true, value: { width, height, bytes } };
}

export function generateLinearBarcode(
  request: LinearBarcodeRequest,
  renderer: LinearBarcodeSvgRenderer,
): ToolExecutionResult<GeneratedBarcode> {
  const validated = validateLinearBarcodeRequest(request);
  if (!validated.ok) return validated;
  let svg: string;
  try {
    svg = renderer.render(request.symbology, request);
  } catch {
    return failure(
      "INVALID_INPUT",
      "The selected barcode standard could not encode this value.",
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
      svg,
      width: inspected.value.width,
      height: inspected.value.height,
      svgBytes: inspected.value.bytes,
      svgFileName: "linear-barcode.svg",
      pngFileName: "linear-barcode.png",
    },
  };
}
