import { describe, expect, it } from "vitest";

import { generateColorPalette } from "./transform";
import type {
  ColorPaletteRequest,
  ColorPaletteResult,
  PaletteScheme,
} from "./types";

function generate(
  overrides: Partial<ColorPaletteRequest> = {},
): ColorPaletteResult {
  const result = generateColorPalette({
    seed: "#336699",
    scheme: "monochromatic",
    steps: "5",
    ...overrides,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("color palette generator", () => {
  it.each([
    ["monochromatic", ["base"]],
    ["analogous", ["left", "base", "right"]],
    ["complementary", ["base", "complement"]],
    ["triadic", ["base", "triad-2", "triad-3"]],
  ] as const)("generates stable %s anchor ordering", (scheme, roles) => {
    const result = generate({ scheme, steps: "3" });

    expect(result.groups.map((group) => group.role)).toEqual(roles);
    expect(result.groups.every((group) => group.swatches.length === 3)).toBe(
      true,
    );
    expect(result.groups[0]?.swatches.map((swatch) => swatch.oklch.l)).toEqual([
      "0.95",
      "0.575",
      "0.2",
    ]);
  });

  it("normalizes hue offsets and orders every scale from light to dark", () => {
    const result = generate({
      seed: "#FF00AA",
      scheme: "analogous",
      steps: "12",
    });

    expect(result.groups.map((group) => group.hueOffset)).toEqual([-30, 0, 30]);
    for (const group of result.groups) {
      expect(Number(group.hue)).toBeGreaterThanOrEqual(0);
      expect(Number(group.hue)).toBeLessThan(360);
      expect(group.swatches.map((swatch) => swatch.step)).toEqual(
        Array.from({ length: 12 }, (_, index) => index + 1),
      );
      expect(
        group.swatches.every(
          (swatch, index) =>
            index === 0 ||
            Number(group.swatches[index - 1]!.oklch.l) > Number(swatch.oklch.l),
        ),
      ).toBe(true);
    }
  });

  it("maps only chroma at the sRGB boundary and reports every mapping", () => {
    const result = generate({
      seed: "#FF0000",
      scheme: "triadic",
      steps: "5",
    });
    const mapped = result.groups.flatMap((group) =>
      group.swatches.filter((swatch) => swatch.gamutMapped),
    );

    expect(mapped.length).toBeGreaterThan(0);
    expect(result.gamutMappedCount).toBe(mapped.length);
    for (const swatch of mapped) {
      expect(Number(swatch.oklch.c)).toBeLessThan(
        Number(swatch.requestedChroma),
      );
      expect(swatch.oklch.h).not.toBe("");
      expect(swatch.hex).toMatch(/^#[\dA-F]{6}$/u);
    }
    expect(JSON.parse(result.json).gamutMappedCount).toBe(mapped.length);
  });

  it("exports stable CSS variables and complete JSON", () => {
    const result = generate({
      seed: "#369",
      scheme: "complementary",
      steps: "3",
    });

    expect(result.seed).toBe("#336699");
    expect(result.css).toBe(
      [
        ":root {",
        `  --palette-base-1: ${result.groups[0]!.swatches[0]!.hex};`,
        `  --palette-base-2: ${result.groups[0]!.swatches[1]!.hex};`,
        `  --palette-base-3: ${result.groups[0]!.swatches[2]!.hex};`,
        `  --palette-complement-1: ${result.groups[1]!.swatches[0]!.hex};`,
        `  --palette-complement-2: ${result.groups[1]!.swatches[1]!.hex};`,
        `  --palette-complement-3: ${result.groups[1]!.swatches[2]!.hex};`,
        "}",
      ].join("\n"),
    );
    expect(JSON.parse(result.json)).toMatchObject({
      version: 1,
      seed: "#336699",
      scheme: "complementary",
      steps: 3,
      groups: [
        {
          role: "base",
          hueOffset: 0,
          swatches: [{ step: 1 }, { step: 2 }, { step: 3 }],
        },
        {
          role: "complement",
          hueOffset: 180,
          swatches: [{ step: 1 }, { step: 2 }, { step: 3 }],
        },
      ],
    });
  });

  it.each([
    [{ seed: "", steps: "5" }, "EMPTY_INPUT", "seed"],
    [{ seed: "#12", steps: "5" }, "INVALID_INPUT", "seed"],
    [{ seed: "#33669980", steps: "5" }, "INVALID_INPUT", "seed"],
    [{ steps: "" }, "EMPTY_INPUT", "steps"],
    [{ steps: "3.5" }, "INVALID_INPUT", "steps"],
    [{ steps: "2" }, "UNSUPPORTED_VALUE", "steps"],
    [{ steps: "13" }, "UNSUPPORTED_VALUE", "steps"],
    [{ scheme: "square" as PaletteScheme }, "UNSUPPORTED_VALUE", "scheme"],
  ] as const)("reports stable errors for %j", (overrides, code, path) => {
    expect(
      generateColorPalette({
        seed: "#336699",
        scheme: "monochromatic",
        steps: "5",
        ...overrides,
      }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ code, path }),
    });
  });
});
