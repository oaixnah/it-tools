import { describe, expect, it } from "vitest";

import {
  colorFailure,
  colorToHex,
  formatColorNumber,
  normalizeColorHue,
  oklchToSrgb,
  parseColorNumber,
  parseHexColor,
  relativeLuminance,
  srgbToOklch,
} from "./foundations";

describe("color foundations", () => {
  it("constructs stable typed failures", () => {
    expect(
      colorFailure("UNSUPPORTED_VALUE", "Unsupported color.", "color"),
    ).toEqual({
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        message: "Unsupported color.",
        path: "color",
      },
    });
  });

  it("parses finite decimal boundaries without changing field paths", () => {
    expect(parseColorNumber(" 1e2 ", "value", 0, 100)).toEqual({
      ok: true,
      value: 100,
    });
    expect(parseColorNumber("", "value", 0, 100)).toEqual({
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter a value.",
        path: "value",
      },
    });
    expect(parseColorNumber("Infinity", "value", 0, 100)).toEqual({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Enter a finite decimal number.",
        path: "value",
      },
    });
    expect(parseColorNumber("101", "value", 0, 100)).toEqual({
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        message: "The value must be between 0 and 100.",
        path: "value",
      },
    });
  });

  it("normalizes supported HEX forms and preserves optional alpha", () => {
    expect(
      parseHexColor("#3698", "color", {
        allowAlpha: true,
        emptyMessage: "Enter a color.",
        invalidMessage: "Invalid color.",
      }),
    ).toEqual({
      ok: true,
      value: {
        rgb: {
          r: 0x33 / 255,
          g: 0x66 / 255,
          b: 0x99 / 255,
        },
        embeddedAlpha: 0x88 / 255,
      },
    });
    expect(
      parseHexColor("#1122334", "color", {
        allowAlpha: true,
        emptyMessage: "Enter a color.",
        invalidMessage: "Invalid color.",
      }),
    ).toEqual({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Invalid color.",
        path: "color",
      },
    });
    expect(
      parseHexColor("#33669980", "color", {
        allowAlpha: false,
        emptyMessage: "Enter a color.",
        invalidMessage: "Invalid color.",
      }),
    ).toEqual({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Invalid color.",
        path: "color",
      },
    });
  });

  it("formats deterministic numbers, hues, and HEX values", () => {
    expect(formatColorNumber(-0.00000001, 6)).toBe("0");
    expect(formatColorNumber(12.34, 4)).toBe("12.34");
    expect(normalizeColorHue(-30)).toBe(330);
    expect(normalizeColorHue(390)).toBe(30);
    expect(colorToHex({ r: 0.2, g: 0.4, b: 0.6 }, 0.5)).toBe("#33669980");
  });

  it("round-trips sRGB through OKLCH and identifies real gamut overflow", () => {
    const rgb = { r: 0.2, g: 0.4, b: 0.6 };
    const roundTrip = oklchToSrgb(srgbToOklch(rgb));

    expect(roundTrip.inGamut).toBe(true);
    expect(roundTrip.rgb.r).toBeCloseTo(rgb.r, 6);
    expect(roundTrip.rgb.g).toBeCloseTo(rgb.g, 6);
    expect(roundTrip.rgb.b).toBeCloseTo(rgb.b, 6);
    expect(oklchToSrgb({ l: 0.7, c: 0.5, h: 30 }).inGamut).toBe(false);
  });

  it("uses WCAG relative luminance endpoints", () => {
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBe(0);
    expect(relativeLuminance({ r: 1, g: 1, b: 1 })).toBe(1);
  });
});
