import {
  code128,
  code39,
  datamatrix,
  drawingSVG,
  ean13,
  ean8,
  pdf417,
  upca,
} from "@bwip-js/generic";

import type { MatrixBarcodeSvgRenderer } from "./matrix-transform";
import type { RetailBarcodeSvgRenderer } from "./retail-transform";
import type {
  BarcodeAppearance,
  BarcodeSymbology,
  LinearBarcodeRequest,
  LinearBarcodeSymbology,
  MatrixBarcodeRequest,
  RetailBarcodeRequest,
} from "./types";
import type { LinearBarcodeSvgRenderer } from "./transform";

function colors(request: BarcodeAppearance) {
  return {
    barcolor: request.foreground.slice(1),
    textcolor: request.foreground.slice(1),
    backgroundcolor: request.background.slice(1),
  };
}

function sharedOptions<Symbology extends BarcodeSymbology>(
  bcid: Symbology,
  request: BarcodeAppearance & { text: string },
) {
  return {
    bcid,
    text: request.text,
    scale: request.scale,
    padding: request.padding,
    includetext: request.includeText,
    textxalign: "center",
    ...colors(request),
  } as const;
}

export const bwipLinearBarcodeRenderer: LinearBarcodeSvgRenderer = {
  render(symbology: LinearBarcodeSymbology, request: LinearBarcodeRequest) {
    const options = {
      ...sharedOptions(symbology, request),
      height: 12,
    } as const;
    return symbology === "code128"
      ? code128(options, drawingSVG())
      : code39(options, drawingSVG());
  },
};

export const bwipRetailBarcodeRenderer: RetailBarcodeSvgRenderer = {
  render(symbology, request: RetailBarcodeRequest) {
    const options = {
      ...sharedOptions(symbology, request),
      height: 12,
    } as const;
    if (symbology === "ean13") return ean13(options, drawingSVG());
    if (symbology === "ean8") return ean8(options, drawingSVG());
    return upca(options, drawingSVG());
  },
};

export const bwipMatrixBarcodeRenderer: MatrixBarcodeSvgRenderer = {
  render(symbology, request: MatrixBarcodeRequest) {
    const options = sharedOptions(symbology, request);
    return symbology === "datamatrix"
      ? datamatrix(options, drawingSVG())
      : pdf417(options, drawingSVG());
  },
};
