import { describe, expect, it } from "vitest";

import { convertColor } from "./transform";
import type { ColorConversionRequest } from "./types";

function convert(request: ColorConversionRequest) {
  const result = convertColor(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("color converter", () => {
  it("converts HEX with embedded alpha into every representation", () => {
    const result = convert({ model: "hex", hex: "#3698", alpha: "1" });

    expect(result).toMatchObject({
      inputModel: "hex",
      alpha: "0.533333",
      hex: "#33669988",
      rgb: { r: "51", g: "102", b: "153" },
      hsl: { h: "210", s: "50", l: "40" },
      hsv: { h: "210", s: "66.667", v: "60" },
      cmyk: { c: "66.667", m: "33.333", y: "0", k: "40" },
    });
    expect(result.previewCss).toBe("rgb(51 102 153 / 0.533333)");
  });

  it.each([
    [{ model: "rgb", r: "255", g: "0", b: "0", alpha: "1" }, "#FF0000"],
    [{ model: "hsl", h: "120", s: "100", l: "50", alpha: "1" }, "#00FF00"],
    [{ model: "hsv", h: "240", s: "100", v: "100", alpha: "1" }, "#0000FF"],
    [
      { model: "cmyk", c: "0", m: "100", y: "100", k: "0", alpha: "1" },
      "#FF0000",
    ],
    [{ model: "oklch", l: "0", c: "0", h: "0", alpha: "1" }, "#000000"],
  ] as const)("converts a %s source through sRGB", (request, expected) => {
    expect(convert(request).hex).toBe(expected);
  });

  it("uses deterministic achromatic and pure-black values", () => {
    const gray = convert({
      model: "rgb",
      r: "127.5",
      g: "127.5",
      b: "127.5",
      alpha: "0.5",
    });
    expect(gray.hsl.h).toBe("0");
    expect(gray.hsv.h).toBe("0");
    expect(gray.oklch.h).toBe("0");
    expect(gray.hex).toBe("#80808080");

    expect(
      convert({ model: "rgb", r: "0", g: "0", b: "0", alpha: "1" }).cmyk,
    ).toEqual({ c: "0", m: "0", y: "0", k: "100" });
  });

  it("round-trips an in-gamut OKLCH representation", () => {
    const first = convert({ model: "hex", hex: "#336699", alpha: "0.25" });
    const second = convert({
      model: "oklch",
      ...first.oklch,
      alpha: first.alpha,
    });

    expect(second.rgb).toEqual({ r: "51", g: "102", b: "153" });
    expect(second.alpha).toBe("0.25");
  });

  it("exports stable standard CSS and complete JSON", () => {
    const result = convert({
      model: "rgb",
      r: "51",
      g: "102",
      b: "153",
      alpha: "1",
    });
    expect(result.css).toBe(
      [
        ":root {",
        "  --color-hex: #336699;",
        "  --color-rgb: rgb(51 102 153);",
        "  --color-hsl: hsl(210 50% 40%);",
        `  --color-oklch: oklch(${result.oklch.l} ${result.oklch.c} ${result.oklch.h});`,
        "}",
      ].join("\n"),
    );
    expect(JSON.parse(result.json)).toEqual({
      version: 1,
      inputModel: "rgb",
      alpha: 1,
      hex: "#336699",
      rgb: { r: 51, g: 102, b: 153 },
      hsl: { h: 210, s: 50, l: 40 },
      hsv: { h: 210, s: 66.667, v: 60 },
      cmyk: { c: 66.667, m: 33.333, y: 0, k: 40 },
      oklch: {
        l: Number(result.oklch.l),
        c: Number(result.oklch.c),
        h: Number(result.oklch.h),
      },
    });
  });

  it.each([
    [{ model: "hex", hex: "", alpha: "1" }, "EMPTY_INPUT", "hex.hex"],
    [{ model: "hex", hex: "#12", alpha: "1" }, "INVALID_INPUT", "hex.hex"],
    [
      { model: "rgb", r: "NaN", g: "0", b: "0", alpha: "1" },
      "INVALID_INPUT",
      "rgb.r",
    ],
    [
      { model: "hsl", h: "0", s: "101", l: "50", alpha: "1" },
      "UNSUPPORTED_VALUE",
      "hsl.s",
    ],
    [
      { model: "hsv", h: "-1", s: "50", v: "50", alpha: "1" },
      "UNSUPPORTED_VALUE",
      "hsv.h",
    ],
    [
      { model: "cmyk", c: "0", m: "0", y: "0", k: "0", alpha: "2" },
      "UNSUPPORTED_VALUE",
      "cmyk.alpha",
    ],
  ] as const)("reports stable errors for %j", (request, code, path) => {
    expect(convertColor(request)).toEqual({
      ok: false,
      error: expect.objectContaining({ code, path }),
    });
  });

  it("blocks real out-of-sRGB OKLCH without clipping", () => {
    expect(
      convertColor({
        model: "oklch",
        l: "0.7",
        c: "0.5",
        h: "30",
        alpha: "1",
      }),
    ).toEqual({
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        message: "This OKLCH color is outside the sRGB gamut.",
        path: "oklch.c",
      },
    });
  });
});
