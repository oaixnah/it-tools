import type { ToolExecutionResult } from "../types";
import {
  colorGamutEpsilon,
  colorToHex,
  compandSrgbChannel,
  formatColorNumber,
  linearizeSrgbChannel,
  parseColorNumber,
  parseHexColor,
  stabilizeColorUnit,
  type SrgbColor,
} from "../color/foundations";
import type {
  CmykColor,
  ColorConversionRequest,
  ColorConversionResult,
  HslColor,
  HsvColor,
  OklchColor,
  RgbColor,
} from "./types";

interface ParsedColor {
  rgb: SrgbColor;
  alpha: number;
}

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "UNSUPPORTED_VALUE",
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function parseNumber(
  value: string,
  path: string,
  minimum: number,
  maximum?: number,
): ToolExecutionResult<number> {
  return parseColorNumber(value, path, minimum, maximum);
}

function parseAlpha(value: string, model: string) {
  return parseNumber(value, `${model}.alpha`, 0, 1);
}

function format(value: number, decimals: number) {
  return formatColorNumber(value, decimals);
}

function linearize(value: number) {
  return linearizeSrgbChannel(value);
}

function compand(value: number) {
  return compandSrgbChannel(value);
}

function parseHex(
  request: Extract<ColorConversionRequest, { model: "hex" }>,
): ToolExecutionResult<ParsedColor> {
  const parsed = parseHexColor(request.hex, "hex.hex", {
    allowAlpha: true,
    emptyMessage: "Enter a HEX color.",
    invalidMessage: "Use #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.",
  });
  if (!parsed.ok) return parsed;
  const alpha =
    parsed.value.embeddedAlpha !== undefined
      ? { ok: true as const, value: parsed.value.embeddedAlpha }
      : parseAlpha(request.alpha, "hex");
  if (!alpha.ok) return alpha;
  return {
    ok: true,
    value: {
      rgb: parsed.value.rgb,
      alpha: alpha.value,
    },
  };
}

function parseRgb(
  request: Extract<ColorConversionRequest, { model: "rgb" }>,
): ToolExecutionResult<ParsedColor> {
  const r = parseNumber(request.r, "rgb.r", 0, 255);
  if (!r.ok) return r;
  const g = parseNumber(request.g, "rgb.g", 0, 255);
  if (!g.ok) return g;
  const b = parseNumber(request.b, "rgb.b", 0, 255);
  if (!b.ok) return b;
  const alpha = parseAlpha(request.alpha, "rgb");
  if (!alpha.ok) return alpha;
  return {
    ok: true,
    value: {
      rgb: { r: r.value / 255, g: g.value / 255, b: b.value / 255 },
      alpha: alpha.value,
    },
  };
}

function hueToRgb(p: number, q: number, hue: number) {
  let h = hue;
  if (h < 0) h += 1;
  if (h > 1) h -= 1;
  if (h < 1 / 6) return p + (q - p) * 6 * h;
  if (h < 1 / 2) return q;
  if (h < 2 / 3) return p + (q - p) * (2 / 3 - h) * 6;
  return p;
}

function parseHsl(
  request: Extract<ColorConversionRequest, { model: "hsl" }>,
): ToolExecutionResult<ParsedColor> {
  const h = parseNumber(request.h, "hsl.h", 0, 360);
  if (!h.ok) return h;
  const s = parseNumber(request.s, "hsl.s", 0, 100);
  if (!s.ok) return s;
  const l = parseNumber(request.l, "hsl.l", 0, 100);
  if (!l.ok) return l;
  const alpha = parseAlpha(request.alpha, "hsl");
  if (!alpha.ok) return alpha;
  const hue = h.value === 360 ? 0 : h.value / 360;
  const saturation = s.value / 100;
  const lightness = l.value / 100;
  if (saturation === 0) {
    return {
      ok: true,
      value: {
        rgb: { r: lightness, g: lightness, b: lightness },
        alpha: alpha.value,
      },
    };
  }
  const q =
    lightness < 0.5
      ? lightness * (1 + saturation)
      : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  return {
    ok: true,
    value: {
      rgb: {
        r: hueToRgb(p, q, hue + 1 / 3),
        g: hueToRgb(p, q, hue),
        b: hueToRgb(p, q, hue - 1 / 3),
      },
      alpha: alpha.value,
    },
  };
}

function parseHsv(
  request: Extract<ColorConversionRequest, { model: "hsv" }>,
): ToolExecutionResult<ParsedColor> {
  const h = parseNumber(request.h, "hsv.h", 0, 360);
  if (!h.ok) return h;
  const s = parseNumber(request.s, "hsv.s", 0, 100);
  if (!s.ok) return s;
  const v = parseNumber(request.v, "hsv.v", 0, 100);
  if (!v.ok) return v;
  const alpha = parseAlpha(request.alpha, "hsv");
  if (!alpha.ok) return alpha;
  const hue = h.value === 360 ? 0 : h.value / 60;
  const saturation = s.value / 100;
  const value = v.value / 100;
  const chroma = value * saturation;
  const x = chroma * (1 - Math.abs((hue % 2) - 1));
  const offset = value - chroma;
  const sector = Math.floor(hue) % 6;
  const channels: [number, number, number][] = [
    [chroma, x, 0],
    [x, chroma, 0],
    [0, chroma, x],
    [0, x, chroma],
    [x, 0, chroma],
    [chroma, 0, x],
  ];
  const [r, g, b] = channels[sector] ?? channels[0]!;
  return {
    ok: true,
    value: {
      rgb: { r: r + offset, g: g + offset, b: b + offset },
      alpha: alpha.value,
    },
  };
}

function parseCmyk(
  request: Extract<ColorConversionRequest, { model: "cmyk" }>,
): ToolExecutionResult<ParsedColor> {
  const c = parseNumber(request.c, "cmyk.c", 0, 100);
  if (!c.ok) return c;
  const m = parseNumber(request.m, "cmyk.m", 0, 100);
  if (!m.ok) return m;
  const y = parseNumber(request.y, "cmyk.y", 0, 100);
  if (!y.ok) return y;
  const k = parseNumber(request.k, "cmyk.k", 0, 100);
  if (!k.ok) return k;
  const alpha = parseAlpha(request.alpha, "cmyk");
  if (!alpha.ok) return alpha;
  return {
    ok: true,
    value: {
      rgb: {
        r: (1 - c.value / 100) * (1 - k.value / 100),
        g: (1 - m.value / 100) * (1 - k.value / 100),
        b: (1 - y.value / 100) * (1 - k.value / 100),
      },
      alpha: alpha.value,
    },
  };
}

function parseOklch(
  request: Extract<ColorConversionRequest, { model: "oklch" }>,
): ToolExecutionResult<ParsedColor> {
  const lightness = parseNumber(request.l, "oklch.l", 0, 1);
  if (!lightness.ok) return lightness;
  const chroma = parseNumber(request.c, "oklch.c", 0);
  if (!chroma.ok) return chroma;
  const hue = parseNumber(request.h, "oklch.h", 0, 360);
  if (!hue.ok) return hue;
  const alpha = parseAlpha(request.alpha, "oklch");
  if (!alpha.ok) return alpha;

  const radians = (hue.value === 360 ? 0 : hue.value) * (Math.PI / 180);
  const a = chroma.value * Math.cos(radians);
  const b = chroma.value * Math.sin(radians);
  const lPrime = lightness.value + 0.3963377774 * a + 0.2158037573 * b;
  const mPrime = lightness.value - 0.1055613458 * a - 0.0638541728 * b;
  const sPrime = lightness.value - 0.0894841775 * a - 1.291485548 * b;
  const l = lPrime ** 3;
  const m = mPrime ** 3;
  const s = sPrime ** 3;
  const linear = {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
  if (
    linear.r < -colorGamutEpsilon ||
    linear.r > 1 + colorGamutEpsilon ||
    linear.g < -colorGamutEpsilon ||
    linear.g > 1 + colorGamutEpsilon ||
    linear.b < -colorGamutEpsilon ||
    linear.b > 1 + colorGamutEpsilon
  ) {
    return failure(
      "UNSUPPORTED_VALUE",
      "This OKLCH color is outside the sRGB gamut.",
      "oklch.c",
    );
  }
  return {
    ok: true,
    value: {
      rgb: {
        r: compand(stabilizeColorUnit(linear.r)),
        g: compand(stabilizeColorUnit(linear.g)),
        b: compand(stabilizeColorUnit(linear.b)),
      },
      alpha: alpha.value,
    },
  };
}

function parseRequest(
  request: ColorConversionRequest,
): ToolExecutionResult<ParsedColor> {
  switch (request.model) {
    case "hex":
      return parseHex(request);
    case "rgb":
      return parseRgb(request);
    case "hsl":
      return parseHsl(request);
    case "hsv":
      return parseHsv(request);
    case "cmyk":
      return parseCmyk(request);
    case "oklch":
      return parseOklch(request);
  }
}

function rgbToHsl(rgb: SrgbColor): HslColor {
  const maximum = Math.max(rgb.r, rgb.g, rgb.b);
  const minimum = Math.min(rgb.r, rgb.g, rgb.b);
  const delta = maximum - minimum;
  const lightness = (maximum + minimum) / 2;
  let hue = 0;
  if (delta !== 0) {
    if (maximum === rgb.r) hue = ((rgb.g - rgb.b) / delta) % 6;
    else if (maximum === rgb.g) hue = (rgb.b - rgb.r) / delta + 2;
    else hue = (rgb.r - rgb.g) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  const saturation =
    delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  return {
    h: format(hue, 3),
    s: format(saturation * 100, 3),
    l: format(lightness * 100, 3),
  };
}

function rgbToHsv(rgb: SrgbColor): HsvColor {
  const maximum = Math.max(rgb.r, rgb.g, rgb.b);
  const minimum = Math.min(rgb.r, rgb.g, rgb.b);
  const delta = maximum - minimum;
  let hue = 0;
  if (delta !== 0) {
    if (maximum === rgb.r) hue = ((rgb.g - rgb.b) / delta) % 6;
    else if (maximum === rgb.g) hue = (rgb.b - rgb.r) / delta + 2;
    else hue = (rgb.r - rgb.g) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return {
    h: format(hue, 3),
    s: format(maximum === 0 ? 0 : (delta / maximum) * 100, 3),
    v: format(maximum * 100, 3),
  };
}

function rgbToCmyk(rgb: SrgbColor): CmykColor {
  const black = 1 - Math.max(rgb.r, rgb.g, rgb.b);
  if (black === 1) return { c: "0", m: "0", y: "0", k: "100" };
  return {
    c: format(((1 - rgb.r - black) / (1 - black)) * 100, 3),
    m: format(((1 - rgb.g - black) / (1 - black)) * 100, 3),
    y: format(((1 - rgb.b - black) / (1 - black)) * 100, 3),
    k: format(black * 100, 3),
  };
}

function rgbToOklch(rgb: SrgbColor): OklchColor {
  const r = linearize(rgb.r);
  const g = linearize(rgb.g);
  const b = linearize(rgb.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const labB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.sqrt(a * a + labB * labB);
  let hue = chroma < 1e-6 ? 0 : (Math.atan2(labB, a) * 180) / Math.PI;
  if (hue < 0) hue += 360;
  return {
    l: format(lightness, 6),
    c: format(chroma, 6),
    h: format(hue, 3),
  };
}

function buildResult(
  request: ColorConversionRequest,
  parsed: ParsedColor,
): ColorConversionResult {
  const rgb: SrgbColor = {
    r: stabilizeColorUnit(parsed.rgb.r),
    g: stabilizeColorUnit(parsed.rgb.g),
    b: stabilizeColorUnit(parsed.rgb.b),
  };
  const alpha = format(parsed.alpha, 6);
  const hex = colorToHex(rgb, parsed.alpha);
  const rgbResult: RgbColor = {
    r: format(rgb.r * 255, 3),
    g: format(rgb.g * 255, 3),
    b: format(rgb.b * 255, 3),
  };
  const hsl = rgbToHsl(rgb);
  const hsv = rgbToHsv(rgb);
  const cmyk = rgbToCmyk(rgb);
  const oklch = rgbToOklch(rgb);
  const alphaCss = parsed.alpha === 1 ? "" : ` / ${alpha}`;
  const rgbCss = `rgb(${rgbResult.r} ${rgbResult.g} ${rgbResult.b}${alphaCss})`;
  const css = [
    ":root {",
    `  --color-hex: ${hex};`,
    `  --color-rgb: ${rgbCss};`,
    `  --color-hsl: hsl(${hsl.h} ${hsl.s}% ${hsl.l}%${alphaCss});`,
    `  --color-oklch: oklch(${oklch.l} ${oklch.c} ${oklch.h}${alphaCss});`,
    "}",
  ].join("\n");
  const jsonValue = {
    version: 1,
    inputModel: request.model,
    alpha: Number(alpha),
    hex,
    rgb: Object.fromEntries(
      Object.entries(rgbResult).map(([key, value]) => [key, Number(value)]),
    ),
    hsl: Object.fromEntries(
      Object.entries(hsl).map(([key, value]) => [key, Number(value)]),
    ),
    hsv: Object.fromEntries(
      Object.entries(hsv).map(([key, value]) => [key, Number(value)]),
    ),
    cmyk: Object.fromEntries(
      Object.entries(cmyk).map(([key, value]) => [key, Number(value)]),
    ),
    oklch: Object.fromEntries(
      Object.entries(oklch).map(([key, value]) => [key, Number(value)]),
    ),
  };
  return {
    version: 1,
    inputModel: request.model,
    alpha,
    hex,
    rgb: rgbResult,
    hsl,
    hsv,
    cmyk,
    oklch,
    previewCss: rgbCss,
    css,
    json: JSON.stringify(jsonValue, null, 2),
  };
}

export function convertColor(
  request: ColorConversionRequest,
): ToolExecutionResult<ColorConversionResult> {
  const parsed = parseRequest(request);
  if (!parsed.ok) return parsed;
  return { ok: true, value: buildResult(request, parsed.value) };
}
