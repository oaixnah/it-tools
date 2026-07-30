import {
  colorToHex,
  formatColorNumber,
  parseColorNumber,
  parseHexColor,
} from "../color/foundations";
import type { ToolExecutionResult } from "../types";
import type {
  CssGradientRequest,
  CssGradientResult,
  GradientGeometry,
  NormalizedGradientStop,
  RadialGradientPosition,
  RadialGradientShape,
} from "./types";

const radialShapes = ["circle", "ellipse"] as const;
const radialPositions = [
  "center",
  "top",
  "top-right",
  "right",
  "bottom-right",
  "bottom",
  "bottom-left",
  "left",
  "top-left",
] as const;

const radialPositionCss: Record<RadialGradientPosition, string> = {
  center: "center",
  top: "top",
  "top-right": "top right",
  right: "right",
  "bottom-right": "bottom right",
  bottom: "bottom",
  "bottom-left": "bottom left",
  left: "left",
  "top-left": "top left",
};

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "UNSUPPORTED_VALUE",
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function includesValue<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return typeof value === "string" && values.includes(value as T);
}

function parseStops(
  stops: CssGradientRequest["stops"],
): ToolExecutionResult<NormalizedGradientStop[]> {
  if (!Array.isArray(stops)) {
    return failure("INVALID_INPUT", "Enter gradient stops.", "stops");
  }
  if (stops.length < 2 || stops.length > 12) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Use between 2 and 12 gradient stops.",
      "stops",
    );
  }

  const normalized: Array<
    NormalizedGradientStop & { numericPosition: number }
  > = [];
  for (const [index, stop] of stops.entries()) {
    const color = parseHexColor(stop?.color ?? "", `stops.${index}.color`, {
      allowAlpha: true,
      emptyMessage: "Enter a stop color.",
      invalidMessage: "Use #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.",
    });
    if (!color.ok) return color;

    const position = parseColorNumber(
      stop?.position ?? "",
      `stops.${index}.position`,
      0,
      100,
    );
    if (!position.ok) return position;

    normalized.push({
      sourceIndex: index,
      color: colorToHex(color.value.rgb, color.value.embeddedAlpha),
      position: formatColorNumber(position.value, 3),
      numericPosition: position.value,
    });
  }

  return {
    ok: true,
    value: normalized
      .sort(
        (left, right) =>
          left.numericPosition - right.numericPosition ||
          left.sourceIndex - right.sourceIndex,
      )
      .map(({ numericPosition: _numericPosition, ...stop }) => stop),
  };
}

function parseGeometry(
  request: CssGradientRequest,
): ToolExecutionResult<GradientGeometry> {
  if (request.kind === "linear") {
    const angle = parseColorNumber(request.angle, "angle", 0, 360);
    if (!angle.ok) return angle;
    return {
      ok: true,
      value: {
        kind: "linear",
        angle: formatColorNumber(angle.value, 3),
      },
    };
  }
  if (request.kind !== "radial") {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a supported gradient type.",
      "kind",
    );
  }
  if (!includesValue(radialShapes, request.shape)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a supported radial shape.",
      "shape",
    );
  }
  if (!includesValue(radialPositions, request.position)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Choose a supported radial position.",
      "position",
    );
  }
  return {
    ok: true,
    value: {
      kind: "radial",
      shape: request.shape as RadialGradientShape,
      position: request.position as RadialGradientPosition,
    },
  };
}

function buildGradient(
  geometry: GradientGeometry,
  stops: NormalizedGradientStop[],
) {
  const serializedStops = stops
    .map((stop) => `${stop.color} ${stop.position}%`)
    .join(", ");
  if (geometry.kind === "linear") {
    return `linear-gradient(${geometry.angle}deg, ${serializedStops})`;
  }
  return `radial-gradient(${geometry.shape} at ${radialPositionCss[geometry.position]}, ${serializedStops})`;
}

function buildJson(
  geometry: GradientGeometry,
  stops: NormalizedGradientStop[],
  gradient: string,
) {
  return JSON.stringify(
    {
      version: 1,
      kind: geometry.kind,
      geometry:
        geometry.kind === "linear"
          ? { kind: geometry.kind, angle: Number(geometry.angle) }
          : geometry,
      stops: stops.map((stop) => ({
        sourceIndex: stop.sourceIndex,
        color: stop.color,
        position: Number(stop.position),
      })),
      gradient,
    },
    null,
    2,
  );
}

export function generateCssGradient(
  request: CssGradientRequest,
): ToolExecutionResult<CssGradientResult> {
  const geometry = parseGeometry(request);
  if (!geometry.ok) return geometry;
  const stops = parseStops(request.stops);
  if (!stops.ok) return stops;

  const gradient = buildGradient(geometry.value, stops.value);
  const css = [".gradient-preview {", `  background: ${gradient};`, "}"].join(
    "\n",
  );
  const json = buildJson(geometry.value, stops.value, gradient);
  return {
    ok: true,
    value: {
      version: 1,
      kind: geometry.value.kind,
      geometry: geometry.value,
      stops: stops.value,
      gradient,
      css,
      json,
    },
  };
}
