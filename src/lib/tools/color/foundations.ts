import type { ToolError, ToolExecutionResult } from "../types";

export interface SrgbColor {
  r: number;
  g: number;
  b: number;
}

export interface ParsedHexColor {
  rgb: SrgbColor;
  embeddedAlpha?: number;
}

export interface OklchColor {
  l: number;
  c: number;
  h: number;
}

export interface OklchSrgbConversion {
  rgb: SrgbColor;
  inGamut: boolean;
}

export const colorGamutEpsilon = 1e-7;

export function colorFailure<Output = never>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

export function parseColorNumber(
  value: string,
  path: string,
  minimum: number,
  maximum?: number,
): ToolExecutionResult<number> {
  const normalized = value.trim();
  if (!normalized) return colorFailure("EMPTY_INPUT", "Enter a value.", path);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) {
    return colorFailure(
      "INVALID_INPUT",
      "Enter a finite decimal number.",
      path,
    );
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return colorFailure(
      "INVALID_INPUT",
      "Enter a finite decimal number.",
      path,
    );
  }
  if (parsed < minimum || (maximum !== undefined && parsed > maximum)) {
    const range =
      maximum === undefined
        ? `greater than or equal to ${minimum}`
        : `between ${minimum} and ${maximum}`;
    return colorFailure(
      "UNSUPPORTED_VALUE",
      `The value must be ${range}.`,
      path,
    );
  }
  return { ok: true, value: parsed };
}

export function parseHexColor(
  value: string,
  path: string,
  options: {
    allowAlpha: boolean;
    emptyMessage: string;
    invalidMessage: string;
  },
): ToolExecutionResult<ParsedHexColor> {
  const normalized = value.trim();
  if (!normalized) {
    return colorFailure("EMPTY_INPUT", options.emptyMessage, path);
  }
  const pattern = options.allowAlpha
    ? /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i
    : /^#(?:[\da-f]{3}|[\da-f]{6})$/i;
  if (!pattern.test(normalized)) {
    return colorFailure("INVALID_INPUT", options.invalidMessage, path);
  }
  const digits = normalized.slice(1);
  const expanded =
    digits.length <= 4
      ? [...digits].map((digit) => `${digit}${digit}`).join("")
      : digits;
  return {
    ok: true,
    value: {
      rgb: {
        r: Number.parseInt(expanded.slice(0, 2), 16) / 255,
        g: Number.parseInt(expanded.slice(2, 4), 16) / 255,
        b: Number.parseInt(expanded.slice(4, 6), 16) / 255,
      },
      ...(expanded.length === 8
        ? {
            embeddedAlpha: Number.parseInt(expanded.slice(6, 8), 16) / 255,
          }
        : {}),
    },
  };
}

export function stabilizeColorUnit(value: number) {
  if (Math.abs(value) <= colorGamutEpsilon) return 0;
  if (Math.abs(1 - value) <= colorGamutEpsilon) return 1;
  return value;
}

export function formatColorNumber(value: number, decimals: number) {
  const stabilized = Math.abs(value) < 10 ** -(decimals + 1) ? 0 : value;
  return stabilized
    .toFixed(decimals)
    .replace(/\.?0+$/, "")
    .replace(/^-0$/, "0");
}

export function linearizeSrgbChannel(value: number) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function compandSrgbChannel(value: number) {
  return value <= 0.0031308
    ? 12.92 * value
    : 1.055 * value ** (1 / 2.4) - 0.055;
}

export function normalizeColorHue(value: number) {
  const normalized = value % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

export function srgbToOklch(rgb: SrgbColor): OklchColor {
  const r = linearizeSrgbChannel(rgb.r);
  const g = linearizeSrgbChannel(rgb.g);
  const b = linearizeSrgbChannel(rgb.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const labB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.sqrt(a * a + labB * labB);
  const hue =
    chroma < 1e-6
      ? 0
      : normalizeColorHue((Math.atan2(labB, a) * 180) / Math.PI);
  return { l: lightness, c: chroma, h: hue };
}

export function oklchToSrgb(color: OklchColor): OklchSrgbConversion {
  const radians = normalizeColorHue(color.h) * (Math.PI / 180);
  const a = color.c * Math.cos(radians);
  const b = color.c * Math.sin(radians);
  const lPrime = color.l + 0.3963377774 * a + 0.2158037573 * b;
  const mPrime = color.l - 0.1055613458 * a - 0.0638541728 * b;
  const sPrime = color.l - 0.0894841775 * a - 1.291485548 * b;
  const l = lPrime ** 3;
  const m = mPrime ** 3;
  const s = sPrime ** 3;
  const linear = {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
  const inGamut =
    linear.r >= -colorGamutEpsilon &&
    linear.r <= 1 + colorGamutEpsilon &&
    linear.g >= -colorGamutEpsilon &&
    linear.g <= 1 + colorGamutEpsilon &&
    linear.b >= -colorGamutEpsilon &&
    linear.b <= 1 + colorGamutEpsilon;
  return {
    inGamut,
    rgb: {
      r: compandSrgbChannel(inGamut ? stabilizeColorUnit(linear.r) : linear.r),
      g: compandSrgbChannel(inGamut ? stabilizeColorUnit(linear.g) : linear.g),
      b: compandSrgbChannel(inGamut ? stabilizeColorUnit(linear.b) : linear.b),
    },
  };
}

export function colorToHex(rgb: SrgbColor, alpha?: number) {
  const byte = (value: number) =>
    Math.round(value * 255)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  const alphaSuffix = alpha === undefined || alpha === 1 ? "" : byte(alpha);
  return `#${byte(rgb.r)}${byte(rgb.g)}${byte(rgb.b)}${alphaSuffix}`;
}

export function relativeLuminance(rgb: SrgbColor) {
  return (
    0.2126 * linearizeSrgbChannel(rgb.r) +
    0.7152 * linearizeSrgbChannel(rgb.g) +
    0.0722 * linearizeSrgbChannel(rgb.b)
  );
}
