import { describe, expect, it } from "vitest";

import { fileNameForMode, formatSvg } from "./format";

const namespace = "http://www.w3.org/2000/svg";

describe("formatSvg", () => {
  it("pretty-prints sanitized element branches deterministically", () => {
    const result = formatSvg({
      mode: "pretty",
      source: `<svg xmlns="${namespace}" width="20" viewBox="0 0 20 20"><defs><linearGradient id="p"><stop offset="0"/></linearGradient></defs><rect width="20" height="20" fill="url(#p)"/></svg>`,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.artifact.fileName).toBe("formatted.svg");
    expect(result.value.artifact.content).toContain(
      `<svg viewBox="0 0 20 20" width="20" xmlns="${namespace}">\n  <defs>\n    <linearGradient id="p">`,
    );
    expect(result.value.artifact.content).toContain(
      '\n  <rect fill="url(#p)" height="20" width="20"/>\n</svg>\n',
    );
  });

  it("minifies element whitespace while preserving text content exactly", () => {
    const result = formatSvg({
      mode: "minified",
      source: `<svg xmlns="${namespace}">\n  <text x="1" y="2">  A &amp; <tspan> B </tspan> C  </text>\n  <g>\n    <path d="M0 0"/>\n  </g>\n</svg>`,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.artifact.fileName).toBe("minified.svg");
    expect(result.value.artifact.content).toBe(
      `<svg xmlns="${namespace}"><text x="1" y="2">  A &amp; <tspan> B </tspan> C  </text><g><path d="M0 0"/></g></svg>\n`,
    );
  });

  it("removes unsafe source before either formatting mode", () => {
    const marker = "PRIVATE_FORMAT_MARKER_3f12";
    for (const mode of ["pretty", "minified"] as const) {
      const result = formatSvg({
        mode,
        source: `<svg xmlns="${namespace}"><script>${marker}</script><rect onload="${marker}" width="1"/></svg>`,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.value.changedBySanitization).toBe(true);
      expect(result.value.artifact.content).not.toContain(marker);
      expect(JSON.stringify(result.value.diagnostics)).not.toContain(marker);
    }
  });

  it("rejects invalid requests and unsafe or malformed SVG", () => {
    expect(
      formatSvg({ mode: "compact" as "pretty", source: "<svg/>" }).ok,
    ).toBe(false);
    expect(formatSvg({ mode: "pretty", source: "" }).ok).toBe(false);
    expect(formatSvg({ mode: "pretty", source: `<svg><path></svg>` }).ok).toBe(
      false,
    );
  });

  it("maps formatting modes to stable file names", () => {
    expect(fileNameForMode("pretty")).toBe("formatted.svg");
    expect(fileNameForMode("minified")).toBe("minified.svg");
  });
});
