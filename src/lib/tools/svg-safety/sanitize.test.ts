import { describe, expect, it } from "vitest";

import { sanitizeSvg } from "./sanitize";
import {
  maximumSvgAttributes,
  maximumSvgDepth,
  maximumSvgDiagnostics,
  maximumSvgInputBytes,
  maximumSvgNodes,
} from "./types";

const namespace = "http://www.w3.org/2000/svg";

describe("sanitizeSvg", () => {
  it("rebuilds a safe SVG with deterministic attributes and artifacts", () => {
    const result = sanitizeSvg(
      `<svg xmlns="${namespace}" viewBox="0 0 20 20" height="20" width="20"><title>Local icon</title><path stroke="red" fill="none" d="M0 0L20 20"/></svg>`,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ safe: true, changed: false });
    expect(result.value.svg.fileName).toBe("sanitized.svg");
    expect(result.value.report.fileName).toBe("svg-sanitization-report.json");
    expect(result.value.svg.content).toContain(
      'height="20" viewBox="0 0 20 20" width="20"',
    );
  });

  it("removes active content, external references, style, and comments", () => {
    const marker = "PRIVATE_SVG_MARKER_27b1";
    const result = sanitizeSvg(
      `<svg xmlns="${namespace}" onclick="alert(1)"><!--${marker}--><style>path{fill:url(https://example.test/x)}</style><script>${marker}</script><foreignObject><p>${marker}</p></foreignObject><path style="fill:red" fill="url(https://example.test/x)" d="M0 0"/></svg>`,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.changed).toBe(true);
    expect(result.value.svg.content).not.toMatch(
      /script|foreignObject|onclick|style=|example\.test|PRIVATE_SVG_MARKER/u,
    );
    expect(result.value.analysis).toMatchObject({
      removedElements: 3,
      removedAttributes: 3,
      removedComments: 1,
    });
    expect(result.value.report.content).not.toContain(marker);
    expect(result.value.diagnostics.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        "ATTRIBUTE_REMOVED",
        "ELEMENT_REMOVED",
        "COMMENT_REMOVED",
      ]),
    );
  });

  it("keeps resolved local paint references and removes missing targets", () => {
    const result = sanitizeSvg(
      `<svg xmlns="${namespace}"><defs><linearGradient id="paint"><stop offset="0"/></linearGradient></defs><rect fill="url(#paint)"/><circle fill="url(#missing)"/></svg>`,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.svg.content).toContain('fill="url(#paint)"');
    expect(result.value.svg.content).not.toContain("missing");
    expect(result.value.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "UNRESOLVED_REFERENCE_REMOVED" }),
      ]),
    );
  });

  it("removes duplicate identifiers without echoing their values", () => {
    const result = sanitizeSvg(
      `<svg xmlns="${namespace}"><g id="private-id"/><g id="private-id"/></svg>`,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.svg.content.match(/id="private-id"/gu)).toHaveLength(1);
    expect(result.value.report.content).not.toContain("private-id");
  });

  it.each([
    ["empty", ""],
    ["NUL", `<svg xmlns="${namespace}">\0</svg>`],
    ["DOCTYPE", `<!DOCTYPE svg><svg xmlns="${namespace}"/>`],
    ["ENTITY", `<!ENTITY x "y"><svg xmlns="${namespace}"/>`],
    [
      "processing instruction",
      `<?xml version="1.0"?><svg xmlns="${namespace}"/>`,
    ],
    ["malformed XML", `<svg xmlns="${namespace}"><path></svg>`],
    ["wrong root", `<html xmlns="${namespace}"/>`],
  ])("rejects %s input", (_label, source) => {
    expect(sanitizeSvg(source).ok).toBe(false);
  });

  it("enforces input, node, attribute, and depth limits", () => {
    expect(sanitizeSvg("x".repeat(maximumSvgInputBytes + 1)).ok).toBe(false);
    const nodes = `<svg xmlns="${namespace}">${"<g/>".repeat(maximumSvgNodes)}</svg>`;
    expect(sanitizeSvg(nodes).ok).toBe(false);
    const attributes = `<svg xmlns="${namespace}"${Array.from(
      { length: maximumSvgAttributes },
      (_value, index) => ` a${index}=""`,
    ).join("")}/>`;
    expect(sanitizeSvg(attributes).ok).toBe(false);
    const depth = `<svg xmlns="${namespace}">${"<g>".repeat(maximumSvgDepth)}${"</g>".repeat(maximumSvgDepth)}</svg>`;
    expect(sanitizeSvg(depth).ok).toBe(false);
  });

  it("caps source-free diagnostics with a stable truncation marker", () => {
    const source = `<svg xmlns="${namespace}"${Array.from(
      { length: maximumSvgDiagnostics + 1 },
      (_value, index) => ` private-${index}="secret-${index}"`,
    ).join("")}/>`;
    const result = sanitizeSvg(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.diagnostics).toHaveLength(maximumSvgDiagnostics + 1);
    expect(result.value.diagnostics.at(-1)?.code).toBe("DIAGNOSTICS_TRUNCATED");
    expect(result.value.report.content).not.toContain("secret-");
  });

  it("rejects non-text input", () => {
    expect(sanitizeSvg(null).ok).toBe(false);
  });
});
