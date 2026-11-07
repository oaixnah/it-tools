export type PaletteScheme =
  "monochromatic" | "analogous" | "complementary" | "triadic";

export interface ColorPaletteRequest {
  seed: string;
  scheme: PaletteScheme;
  steps: string;
}

export interface PaletteOklch {
  l: string;
  c: string;
  h: string;
}

export interface PaletteSwatch {
  step: number;
  hex: string;
  oklch: PaletteOklch;
  requestedChroma: string;
  gamutMapped: boolean;
}

export type PaletteRole =
  "base" | "left" | "right" | "complement" | "triad-2" | "triad-3";

export interface PaletteGroup {
  role: PaletteRole;
  hueOffset: number;
  hue: string;
  swatches: PaletteSwatch[];
}

export interface ColorPaletteResult {
  version: 1;
  seed: string;
  scheme: PaletteScheme;
  steps: number;
  groups: PaletteGroup[];
  gamutMappedCount: number;
  css: string;
  json: string;
}
