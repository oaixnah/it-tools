import {
  colorToHex,
  formatColorNumber,
  normalizeColorHue,
  oklchToSrgb,
  parseHexColor,
  srgbToOklch,
  type OklchColor,
} from "../color/foundations";
import type { ToolExecutionResult } from "../types";
import type {
  ColorPaletteRequest,
  ColorPaletteResult,
  PaletteGroup,
  PaletteRole,
  PaletteScheme,
  PaletteSwatch,
} from "./types";

interface PaletteAnchor {
  role: PaletteRole;
  offset: number;
}

const anchorsByScheme: Record<PaletteScheme, PaletteAnchor[]> = {
  monochromatic: [{ role: "base", offset: 0 }],
  analogous: [
    { role: "left", offset: -30 },
    { role: "base", offset: 0 },
    { role: "right", offset: 30 },
  ],
  complementary: [
    { role: "base", offset: 0 },
    { role: "complement", offset: 180 },
  ],
  triadic: [
    { role: "base", offset: 0 },
    { role: "triad-2", offset: 120 },
    { role: "triad-3", offset: 240 },
  ],
};

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "UNSUPPORTED_VALUE",
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function parseSteps(value: string): ToolExecutionResult<number> {
  const normalized = value.trim();
  if (!normalized) {
    return failure("EMPTY_INPUT", "Enter a step count.", "steps");
  }
  if (!/^\d+$/u.test(normalized)) {
    return failure("INVALID_INPUT", "Enter a whole number of steps.", "steps");
  }
  const parsed = Number(normalized);
  if (parsed < 3 || parsed > 12) {
    return failure(
      "UNSUPPORTED_VALUE",
      "The step count must be between 3 and 12.",
      "steps",
    );
  }
  return { ok: true, value: parsed };
}

function mapToSrgb(color: OklchColor) {
  const direct = oklchToSrgb(color);
  if (direct.inGamut) {
    return { color, rgb: direct.rgb, gamutMapped: false };
  }

  let lower = 0;
  let upper = color.c;
  let best = oklchToSrgb({ ...color, c: 0 });
  for (let iteration = 0; iteration < 24; iteration += 1) {
    const candidateChroma = (lower + upper) / 2;
    const candidate = oklchToSrgb({ ...color, c: candidateChroma });
    if (candidate.inGamut) {
      lower = candidateChroma;
      best = candidate;
    } else {
      upper = candidateChroma;
    }
  }
  return {
    color: { ...color, c: lower },
    rgb: best.rgb,
    gamutMapped: true,
  };
}

function buildSwatch(
  step: number,
  steps: number,
  hue: number,
  requestedChroma: number,
): PaletteSwatch {
  const lightness = 0.95 - (step * 0.75) / (steps - 1);
  const mapped = mapToSrgb({ l: lightness, c: requestedChroma, h: hue });
  return {
    step: step + 1,
    hex: colorToHex(mapped.rgb),
    oklch: {
      l: formatColorNumber(mapped.color.l, 6),
      c: formatColorNumber(mapped.color.c, 6),
      h: formatColorNumber(mapped.color.h, 3),
    },
    requestedChroma: formatColorNumber(requestedChroma, 6),
    gamutMapped: mapped.gamutMapped,
  };
}

function buildCss(groups: PaletteGroup[]) {
  return [
    ":root {",
    ...groups.flatMap((group) =>
      group.swatches.map(
        (swatch) => `  --palette-${group.role}-${swatch.step}: ${swatch.hex};`,
      ),
    ),
    "}",
  ].join("\n");
}

function buildJson(
  seed: string,
  request: ColorPaletteRequest,
  steps: number,
  groups: PaletteGroup[],
) {
  return JSON.stringify(
    {
      version: 1,
      seed,
      scheme: request.scheme,
      steps,
      gamutMappedCount: groups.reduce(
        (total, group) =>
          total + group.swatches.filter((swatch) => swatch.gamutMapped).length,
        0,
      ),
      groups: groups.map((group) => ({
        role: group.role,
        hueOffset: group.hueOffset,
        hue: Number(group.hue),
        swatches: group.swatches.map((swatch) => ({
          step: swatch.step,
          hex: swatch.hex,
          oklch: {
            l: Number(swatch.oklch.l),
            c: Number(swatch.oklch.c),
            h: Number(swatch.oklch.h),
          },
          requestedChroma: Number(swatch.requestedChroma),
          gamutMapped: swatch.gamutMapped,
        })),
      })),
    },
    null,
    2,
  );
}

export function generateColorPalette(
  request: ColorPaletteRequest,
): ToolExecutionResult<ColorPaletteResult> {
  if (!Object.hasOwn(anchorsByScheme, request.scheme)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a supported palette scheme.",
      "scheme",
    );
  }
  const seed = parseHexColor(request.seed, "seed", {
    allowAlpha: false,
    emptyMessage: "Enter a seed HEX color.",
    invalidMessage: "Use an opaque #RGB or #RRGGBB color.",
  });
  if (!seed.ok) return seed;
  const steps = parseSteps(request.steps);
  if (!steps.ok) return steps;

  const normalizedSeed = colorToHex(seed.value.rgb);
  const seedOklch = srgbToOklch(seed.value.rgb);
  const groups = anchorsByScheme[request.scheme].map((anchor) => {
    const hue = normalizeColorHue(seedOklch.h + anchor.offset);
    return {
      role: anchor.role,
      hueOffset: anchor.offset,
      hue: formatColorNumber(hue, 3),
      swatches: Array.from({ length: steps.value }, (_, index) =>
        buildSwatch(index, steps.value, hue, seedOklch.c),
      ),
    };
  });
  const gamutMappedCount = groups.reduce(
    (total, group) =>
      total + group.swatches.filter((swatch) => swatch.gamutMapped).length,
    0,
  );
  const css = buildCss(groups);
  const json = buildJson(normalizedSeed, request, steps.value, groups);
  return {
    ok: true,
    value: {
      version: 1,
      seed: normalizedSeed,
      scheme: request.scheme,
      steps: steps.value,
      groups,
      gamutMappedCount,
      css,
      json,
    },
  };
}
