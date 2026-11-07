import { describe, expect, it } from "vitest";

import { generateCssGradient } from "./transform";
import type {
  CssGradientRequest,
  CssGradientResult,
  RadialGradientPosition,
} from "./types";

const defaultStops = [
  { color: "#336699", position: "0" },
  { color: "#FFCC00", position: "100" },
];

function generate(
  request: CssGradientRequest = {
    kind: "linear",
    angle: "135",
    stops: defaultStops,
  },
): CssGradientResult {
  const result = generateCssGradient(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("CSS gradient generator", () => {
  it("generates deterministic linear CSS and JSON", () => {
    const result = generate({
      kind: "linear",
      angle: "135.5000",
      stops: [
        { color: "#369", position: "0.000" },
        { color: "#f008", position: "50.1250" },
        { color: "#FFCC00", position: "100" },
      ],
    });

    expect(result.geometry).toEqual({ kind: "linear", angle: "135.5" });
    expect(result.gradient).toBe(
      "linear-gradient(135.5deg, #336699 0%, #FF000088 50.125%, #FFCC00 100%)",
    );
    expect(result.css).toBe(
      [".gradient-preview {", `  background: ${result.gradient};`, "}"].join(
        "\n",
      ),
    );
    expect(JSON.parse(result.json)).toEqual({
      version: 1,
      kind: "linear",
      geometry: { kind: "linear", angle: 135.5 },
      stops: [
        { sourceIndex: 0, color: "#336699", position: 0 },
        { sourceIndex: 1, color: "#FF000088", position: 50.125 },
        { sourceIndex: 2, color: "#FFCC00", position: 100 },
      ],
      gradient: result.gradient,
    });
  });

  it.each([
    ["center", "center"],
    ["top", "top"],
    ["top-right", "top right"],
    ["right", "right"],
    ["bottom-right", "bottom right"],
    ["bottom", "bottom"],
    ["bottom-left", "bottom left"],
    ["left", "left"],
    ["top-left", "top left"],
  ] as const)("supports the %s radial position", (position, cssPosition) => {
    const result = generate({
      kind: "radial",
      shape: "ellipse",
      position,
      stops: defaultStops,
    });

    expect(result.gradient).toBe(
      `radial-gradient(ellipse at ${cssPosition}, #336699 0%, #FFCC00 100%)`,
    );
    expect(result.geometry).toEqual({
      kind: "radial",
      shape: "ellipse",
      position,
    });
  });

  it("sorts stops by position while preserving input order for hard edges", () => {
    const result = generate({
      kind: "linear",
      angle: "90",
      stops: [
        { color: "#FFFFFF", position: "100" },
        { color: "#FF0000", position: "50" },
        { color: "#0000FF", position: "0" },
        { color: "#00FF00", position: "50" },
      ],
    });

    expect(result.stops).toEqual([
      { sourceIndex: 2, color: "#0000FF", position: "0" },
      { sourceIndex: 1, color: "#FF0000", position: "50" },
      { sourceIndex: 3, color: "#00FF00", position: "50" },
      { sourceIndex: 0, color: "#FFFFFF", position: "100" },
    ]);
    expect(result.gradient).toContain("#FF0000 50%, #00FF00 50%");
  });

  it("accepts the two and twelve stop boundaries", () => {
    expect(generate().stops).toHaveLength(2);
    expect(
      generate({
        kind: "radial",
        shape: "circle",
        position: "center",
        stops: Array.from({ length: 12 }, (_, index) => ({
          color: "#1234",
          position: String((index * 100) / 11),
        })),
      }).stops,
    ).toHaveLength(12);
  });

  it.each([
    [
      { kind: "linear", angle: "", stops: defaultStops },
      "EMPTY_INPUT",
      "angle",
    ],
    [
      { kind: "linear", angle: "Infinity", stops: defaultStops },
      "INVALID_INPUT",
      "angle",
    ],
    [
      { kind: "linear", angle: "361", stops: defaultStops },
      "UNSUPPORTED_VALUE",
      "angle",
    ],
    [
      { kind: "conic", angle: "90", stops: defaultStops },
      "UNSUPPORTED_VALUE",
      "kind",
    ],
    [
      {
        kind: "radial",
        shape: "square",
        position: "center",
        stops: defaultStops,
      },
      "UNSUPPORTED_VALUE",
      "shape",
    ],
    [
      {
        kind: "radial",
        shape: "circle",
        position: "middle",
        stops: defaultStops,
      },
      "UNSUPPORTED_VALUE",
      "position",
    ],
    [
      {
        kind: "linear",
        angle: "90",
        stops: [{ color: "#000", position: "0" }],
      },
      "UNSUPPORTED_VALUE",
      "stops",
    ],
    [
      {
        kind: "linear",
        angle: "90",
        stops: Array.from({ length: 13 }, () => ({
          color: "#000",
          position: "0",
        })),
      },
      "UNSUPPORTED_VALUE",
      "stops",
    ],
    [
      {
        kind: "linear",
        angle: "90",
        stops: [
          { color: "", position: "0" },
          { color: "#FFF", position: "100" },
        ],
      },
      "EMPTY_INPUT",
      "stops.0.color",
    ],
    [
      {
        kind: "linear",
        angle: "90",
        stops: [
          { color: "#12", position: "0" },
          { color: "#FFF", position: "100" },
        ],
      },
      "INVALID_INPUT",
      "stops.0.color",
    ],
    [
      {
        kind: "linear",
        angle: "90",
        stops: [
          { color: "#000", position: "" },
          { color: "#FFF", position: "100" },
        ],
      },
      "EMPTY_INPUT",
      "stops.0.position",
    ],
    [
      {
        kind: "linear",
        angle: "90",
        stops: [
          { color: "#000", position: "-1" },
          { color: "#FFF", position: "100" },
        ],
      },
      "UNSUPPORTED_VALUE",
      "stops.0.position",
    ],
  ] as const)(
    "reports a stable error for invalid input",
    (request, code, path) => {
      expect(generateCssGradient(request as CssGradientRequest)).toEqual({
        ok: false,
        error: expect.objectContaining({ code, path }),
      });
    },
  );

  it("rejects every unsupported radial position", () => {
    expect(
      generateCssGradient({
        kind: "radial",
        shape: "circle",
        position: "middle" as RadialGradientPosition,
        stops: defaultStops,
      }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "position" }),
    });
  });
});
