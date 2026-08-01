import { code128, code39, drawingSVG } from "@bwip-js/generic";

import type { LinearBarcodeRequest, LinearBarcodeSymbology } from "./types";
import type { LinearBarcodeSvgRenderer } from "./transform";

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
      barcolor: request.foreground.slice(1),
      textcolor: request.foreground.slice(1),
      backgroundcolor: request.background.slice(1),
    } as const;
    return symbology === "code128"
      ? code128(options, drawingSVG())
      : code39(options, drawingSVG());
  },
};
