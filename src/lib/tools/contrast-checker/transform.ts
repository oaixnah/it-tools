import {
  colorToHex,
  formatColorNumber,
  parseColorNumber,
  parseHexColor,
  relativeLuminance,
  type SrgbColor,
} from "../color/foundations";
import type { ToolExecutionResult } from "../types";
import type { ContrastCheckRequest, ContrastCheckResult } from "./types";

function opaqueHex(value: string) {
  const digits = value.trim().slice(1);
  if (digits.length === 4) return `#${digits.slice(0, 3)}`;
  if (digits.length === 8) return `#${digits.slice(0, 6)}`;
  return value.trim();
}

export function swapContrastColors(
  request: ContrastCheckRequest,
): ContrastCheckRequest {
  return {
    foreground: request.background,
    foregroundAlpha: "1",
    background: opaqueHex(request.foreground),
  };
}

function composite(
  foreground: SrgbColor,
  background: SrgbColor,
  alpha: number,
): SrgbColor {
  return {
    r: foreground.r * alpha + background.r * (1 - alpha),
    g: foreground.g * alpha + background.g * (1 - alpha),
    b: foreground.b * alpha + background.b * (1 - alpha),
  };
}

export function checkContrast(
  request: ContrastCheckRequest,
): ToolExecutionResult<ContrastCheckResult> {
  const foreground = parseHexColor(request.foreground, "foreground", {
    allowAlpha: true,
    emptyMessage: "Enter a foreground HEX color.",
    invalidMessage: "Use #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.",
  });
  if (!foreground.ok) return foreground;

  const background = parseHexColor(request.background, "background", {
    allowAlpha: false,
    emptyMessage: "Enter a background HEX color.",
    invalidMessage: "Use an opaque #RGB or #RRGGBB color.",
  });
  if (!background.ok) return background;

  const alpha =
    foreground.value.embeddedAlpha !== undefined
      ? {
          ok: true as const,
          value: foreground.value.embeddedAlpha,
        }
      : parseColorNumber(request.foregroundAlpha, "foregroundAlpha", 0, 1);
  if (!alpha.ok) return alpha;

  const effectiveForeground = composite(
    foreground.value.rgb,
    background.value.rgb,
    alpha.value,
  );
  const foregroundLuminance = relativeLuminance(effectiveForeground);
  const backgroundLuminance = relativeLuminance(background.value.rgb);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  const rawRatio = (lighter + 0.05) / (darker + 0.05);
  const alphaValue = formatColorNumber(alpha.value, 6);
  const foregroundHex = colorToHex(foreground.value.rgb, alpha.value);
  const backgroundHex = colorToHex(background.value.rgb);
  const effectiveHex = colorToHex(effectiveForeground);
  const ratio = formatColorNumber(rawRatio, 2);
  const foregroundLuminanceValue = formatColorNumber(foregroundLuminance, 6);
  const backgroundLuminanceValue = formatColorNumber(backgroundLuminance, 6);
  const normalText = {
    aa: rawRatio >= 4.5,
    aaa: rawRatio >= 7,
  };
  const largeText = {
    aa: rawRatio >= 3,
    aaa: rawRatio >= 4.5,
  };
  const jsonValue = {
    version: 1,
    foreground: foregroundHex,
    foregroundAlpha: Number(alphaValue),
    background: backgroundHex,
    effectiveForeground: effectiveHex,
    luminance: {
      foreground: Number(foregroundLuminanceValue),
      background: Number(backgroundLuminanceValue),
    },
    contrastRatio: Number(ratio),
    normalText,
    largeText,
  };

  return {
    ok: true,
    value: {
      version: 1,
      foreground: foregroundHex,
      foregroundAlpha: alphaValue,
      background: backgroundHex,
      effectiveForeground: effectiveHex,
      foregroundLuminance: foregroundLuminanceValue,
      backgroundLuminance: backgroundLuminanceValue,
      ratio,
      normalText,
      largeText,
      json: JSON.stringify(jsonValue, null, 2),
    },
  };
}
