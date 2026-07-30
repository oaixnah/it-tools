export type ColorModel = "hex" | "rgb" | "hsl" | "hsv" | "cmyk" | "oklch";

export interface HexColorInput {
  model: "hex";
  hex: string;
  alpha: string;
}

export interface RgbColorInput {
  model: "rgb";
  r: string;
  g: string;
  b: string;
  alpha: string;
}

export interface HslColorInput {
  model: "hsl";
  h: string;
  s: string;
  l: string;
  alpha: string;
}

export interface HsvColorInput {
  model: "hsv";
  h: string;
  s: string;
  v: string;
  alpha: string;
}

export interface CmykColorInput {
  model: "cmyk";
  c: string;
  m: string;
  y: string;
  k: string;
  alpha: string;
}

export interface OklchColorInput {
  model: "oklch";
  l: string;
  c: string;
  h: string;
  alpha: string;
}

export type ColorConversionRequest =
  | HexColorInput
  | RgbColorInput
  | HslColorInput
  | HsvColorInput
  | CmykColorInput
  | OklchColorInput;

export interface RgbColor {
  r: string;
  g: string;
  b: string;
}

export interface HslColor {
  h: string;
  s: string;
  l: string;
}

export interface HsvColor {
  h: string;
  s: string;
  v: string;
}

export interface CmykColor {
  c: string;
  m: string;
  y: string;
  k: string;
}

export interface OklchColor {
  l: string;
  c: string;
  h: string;
}

export interface ColorConversionResult {
  version: 1;
  inputModel: ColorModel;
  alpha: string;
  hex: string;
  rgb: RgbColor;
  hsl: HslColor;
  hsv: HsvColor;
  cmyk: CmykColor;
  oklch: OklchColor;
  previewCss: string;
  css: string;
  json: string;
}
