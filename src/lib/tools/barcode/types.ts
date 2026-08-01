export const linearBarcodeSymbologies = ["code128", "code39"] as const;

export type LinearBarcodeSymbology = (typeof linearBarcodeSymbologies)[number];

export interface BarcodeAppearance {
  scale: number;
  padding: number;
  foreground: string;
  background: string;
  includeText: boolean;
}

export interface LinearBarcodeRequest extends BarcodeAppearance {
  version: 1;
  symbology: LinearBarcodeSymbology;
  text: string;
}

export interface GeneratedBarcode {
  schemaVersion: 1;
  symbology: LinearBarcodeSymbology;
  text: string;
  svg: string;
  width: number;
  height: number;
  svgBytes: number;
  svgFileName: "linear-barcode.svg";
  pngFileName: "linear-barcode.png";
}
