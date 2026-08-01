export const linearBarcodeSymbologies = ["code128", "code39"] as const;
export const retailBarcodeSymbologies = ["ean13", "ean8", "upca"] as const;
export const matrixBarcodeSymbologies = ["datamatrix", "pdf417"] as const;

export type LinearBarcodeSymbology = (typeof linearBarcodeSymbologies)[number];
export type RetailBarcodeSymbology = (typeof retailBarcodeSymbologies)[number];
export type MatrixBarcodeSymbology = (typeof matrixBarcodeSymbologies)[number];
export type BarcodeSymbology =
  LinearBarcodeSymbology | RetailBarcodeSymbology | MatrixBarcodeSymbology;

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

export interface RetailBarcodeRequest extends BarcodeAppearance {
  version: 1;
  symbology: RetailBarcodeSymbology;
  text: string;
}

export interface MatrixBarcodeRequest extends BarcodeAppearance {
  version: 1;
  symbology: MatrixBarcodeSymbology;
  text: string;
}

export interface GeneratedBarcode {
  schemaVersion: 1;
  symbology: BarcodeSymbology;
  text: string;
  svg: string;
  width: number;
  height: number;
  svgBytes: number;
  svgFileName: string;
  pngFileName: string;
}

export interface GeneratedRetailBarcode extends GeneratedBarcode {
  symbology: RetailBarcodeSymbology;
  normalizedText: string;
  checkDigitSource: "calculated" | "validated";
  svgFileName: "retail-barcode.svg";
  pngFileName: "retail-barcode.png";
}

export interface GeneratedMatrixBarcode extends GeneratedBarcode {
  symbology: MatrixBarcodeSymbology;
  utf8Bytes: number;
  svgFileName: "matrix-barcode.svg";
  pngFileName: "matrix-barcode.png";
}

export type BarcodeWorkerInput =
  LinearBarcodeRequest | RetailBarcodeRequest | MatrixBarcodeRequest;
