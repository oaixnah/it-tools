import { describe, expect, it } from "vitest";

import { checkContrast, swapContrastColors } from "./transform";

function check(
  request: Parameters<typeof checkContrast>[0] = {
    foreground: "#000000",
    foregroundAlpha: "1",
    background: "#FFFFFF",
  },
) {
  const result = checkContrast(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("contrast checker", () => {
  it("reports the black and white WCAG maximum", () => {
    expect(check()).toMatchObject({
      foreground: "#000000",
      foregroundAlpha: "1",
      background: "#FFFFFF",
      effectiveForeground: "#000000",
      foregroundLuminance: "0",
      backgroundLuminance: "1",
      ratio: "21",
      normalText: { aa: true, aaa: true },
      largeText: { aa: true, aaa: true },
    });
  });

  it.each([
    ["#777777", { aa: false, aaa: false }, { aa: true, aaa: false }],
    ["#767676", { aa: true, aaa: false }, { aa: true, aaa: true }],
    ["#595959", { aa: true, aaa: true }, { aa: true, aaa: true }],
  ] as const)(
    "evaluates WCAG thresholds for %s",
    (foreground, normal, large) => {
      const result = check({
        foreground,
        foregroundAlpha: "1",
        background: "#FFFFFF",
      });
      expect(result.normalText).toEqual(normal);
      expect(result.largeText).toEqual(large);
    },
  );

  it("composites foreground alpha in sRGB before measuring luminance", () => {
    const result = check({
      foreground: "#000000",
      foregroundAlpha: "0.5",
      background: "#FFFFFF",
    });
    expect(result).toMatchObject({
      foreground: "#00000080",
      foregroundAlpha: "0.5",
      effectiveForeground: "#808080",
      ratio: "3.98",
      normalText: { aa: false, aaa: false },
      largeText: { aa: true, aaa: false },
    });
  });

  it("gives embedded foreground alpha precedence and accepts short HEX", () => {
    const result = check({
      foreground: "#0008",
      foregroundAlpha: "0.25",
      background: "#FFF",
    });
    expect(result.foreground).toBe("#00000088");
    expect(result.foregroundAlpha).toBe("0.533333");
    expect(result.background).toBe("#FFFFFF");
  });

  it("uses raw ratios for thresholds instead of rounded display values", () => {
    const result = check({
      foreground: "#000000",
      foregroundAlpha: "0.5344",
      background: "#FFFFFF",
    });
    expect(result.ratio).toBe("4.5");
    expect(result.normalText.aa).toBe(false);
    expect(result.largeText.aaa).toBe(false);
  });

  it("exports deterministic JSON", () => {
    expect(JSON.parse(check().json)).toEqual({
      version: 1,
      foreground: "#000000",
      foregroundAlpha: 1,
      background: "#FFFFFF",
      effectiveForeground: "#000000",
      luminance: { foreground: 0, background: 1 },
      contrastRatio: 21,
      normalText: { aa: true, aaa: true },
      largeText: { aa: true, aaa: true },
    });
  });

  it("swaps opaque color roles and resets foreground alpha", () => {
    expect(
      swapContrastColors({
        foreground: "#12345680",
        foregroundAlpha: "0.5",
        background: "#ABCDEF",
      }),
    ).toEqual({
      foreground: "#ABCDEF",
      foregroundAlpha: "1",
      background: "#123456",
    });
  });

  it.each([
    [
      { foreground: "", foregroundAlpha: "1", background: "#FFF" },
      "EMPTY_INPUT",
      "foreground",
    ],
    [
      { foreground: "#12", foregroundAlpha: "1", background: "#FFF" },
      "INVALID_INPUT",
      "foreground",
    ],
    [
      { foreground: "#000", foregroundAlpha: "1", background: "#FFF8" },
      "INVALID_INPUT",
      "background",
    ],
    [
      { foreground: "#000", foregroundAlpha: "2", background: "#FFF" },
      "UNSUPPORTED_VALUE",
      "foregroundAlpha",
    ],
  ] as const)("reports stable errors for %j", (request, code, path) => {
    expect(checkContrast(request)).toEqual({
      ok: false,
      error: expect.objectContaining({ code, path }),
    });
  });
});
