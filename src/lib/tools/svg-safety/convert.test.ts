import { base64ToBytes } from "@/lib/tools/binary";
import { describe, expect, it } from "vitest";

import { createSvgDataUri, createSvgPngPlan } from "./convert";
import { maximumSvgRasterDimension, maximumSvgRasterPixels } from "./types";

const namespace = "http://www.w3.org/2000/svg";

describe("SVG conversion planning", () => {
  it("creates a UTF-8 Base64 Data URI from sanitized SVG", () => {
    const marker = "PRIVATE_DATA_URI_3d12";
    const result = createSvgDataUri(
      `<svg xmlns="${namespace}"><script>${marker}</script><text>你好 SVG</text></svg>`,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.artifact.fileName).toBe("svg-data-uri.txt");
    expect(result.value.artifact.content).toMatch(
      /^data:image\/svg\+xml;base64,/u,
    );
    const encoded = result.value.artifact.content.split(",")[1]!;
    const decoded = new TextDecoder().decode(base64ToBytes(encoded));
    expect(decoded).toContain("你好 SVG");
    expect(decoded).not.toContain(marker);
    expect(JSON.stringify(result.value.diagnostics)).not.toContain(marker);
  });

  it("creates a dimensioned PNG plan from sanitized SVG only", () => {
    const marker = "PRIVATE_PNG_PLAN_18a2";
    const result = createSvgPngPlan(
      `<svg xmlns="${namespace}" width="1"><rect onclick="${marker}" width="2" height="2"/></svg>`,
      640,
      480,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      width: 640,
      height: 480,
      changedBySanitization: true,
    });
    expect(result.value.svg).toContain('height="480"');
    expect(result.value.svg).toContain('width="640"');
    expect(result.value.svg).not.toContain(marker);
  });

  it("rejects invalid dimensions and pixel overflow", () => {
    const svg = `<svg xmlns="${namespace}"/>`;
    expect(createSvgPngPlan(svg, 0, 100).ok).toBe(false);
    expect(createSvgPngPlan(svg, 100, maximumSvgRasterDimension + 1).ok).toBe(
      false,
    );
    const width = maximumSvgRasterDimension;
    const height = Math.floor(maximumSvgRasterPixels / width) + 1;
    expect(createSvgPngPlan(svg, width, height).ok).toBe(false);
  });

  it("rejects malformed and empty source for both modes", () => {
    expect(createSvgDataUri("").ok).toBe(false);
    expect(createSvgPngPlan(`<svg><path></svg>`, 100, 100).ok).toBe(false);
  });
});
