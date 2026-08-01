import {
  code128,
  code39,
  drawingSVG,
  ean13,
  ean8,
  upca,
} from "@bwip-js/generic";

import type { RetailBarcodeSvgRenderer } from "./retail-transform";
import type {
  BarcodeAppearance,
  LinearBarcodeRequest,
  LinearBarcodeSymbology,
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

export const bwipLinearBarcodeRenderer: LinearBarcodeSvgRenderer = {
  render(symbology: LinearBarcodeSymbology, request: LinearBarcodeRequest) {
    const options = {
      bcid: symbology,
      text: request.text,
      scale: request.scale,
      padding: request.padding,
      height: 12,
      includetext: request.includeText,
      textxalign: "center",
      ...colors(request),
    } as const;
    return symbology === "code128"
      ? code128(options, drawingSVG())
      : code39(options, drawingSVG());
  },
};

export const bwipRetailBarcodeRenderer: RetailBarcodeSvgRenderer = {
  render(symbology, request: RetailBarcodeRequest) {
    const options = {
      bcid: symbology,
      text: request.text,
      scale: request.scale,
      padding: request.padding,
      height: 12,
      includetext: request.includeText,
      textxalign: "center",
      ...colors(request),
    } as const;
    if (symbology === "ean13") return ean13(options, drawingSVG());
    if (symbology === "ean8") return ean8(options, drawingSVG());
    return upca(options, drawingSVG());
  },
};
