export interface GradientStopRequest {
  color: string;
  position: string;
}

interface GradientRequestBase {
  stops: GradientStopRequest[];
}

export interface LinearGradientRequest extends GradientRequestBase {
  kind: "linear";
  angle: string;
}

export type RadialGradientShape = "circle" | "ellipse";

export type RadialGradientPosition =
  | "center"
  | "top"
  | "top-right"
  | "right"
  | "bottom-right"
  | "bottom"
  | "bottom-left"
  | "left"
  | "top-left";

export interface RadialGradientRequest extends GradientRequestBase {
  kind: "radial";
  shape: RadialGradientShape;
  position: RadialGradientPosition;
}

export type CssGradientRequest = LinearGradientRequest | RadialGradientRequest;

export interface NormalizedGradientStop {
  sourceIndex: number;
  color: string;
  position: string;
}

export type GradientGeometry =
  | { kind: "linear"; angle: string }
  | {
      kind: "radial";
      shape: RadialGradientShape;
      position: RadialGradientPosition;
    };

export interface CssGradientResult {
  version: 1;
  kind: CssGradientRequest["kind"];
  geometry: GradientGeometry;
  stops: NormalizedGradientStop[];
  gradient: string;
  css: string;
  json: string;
}
