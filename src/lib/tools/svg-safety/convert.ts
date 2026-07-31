import { DOMParser, XMLSerializer } from "@xmldom/xmldom";

import { bytesToBase64 } from "@/lib/tools/binary";
import type { ToolExecutionResult } from "@/lib/tools/types";
import { sanitizeSvg } from "./sanitize";
import {
  maximumSvgOutputBytes,
  maximumSvgRasterDimension,
  maximumSvgRasterPixels,
  type SvgDataUriResult,
  type SvgPngPlan,
} from "./types";

const textEncoder = new TextEncoder();

function fail(
  code: "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function validDimension(value: number) {
  return (
    Number.isInteger(value) && value >= 1 && value <= maximumSvgRasterDimension
  );
}

export function createSvgDataUri(
  source: unknown,
): ToolExecutionResult<SvgDataUriResult> {
  const sanitized = sanitizeSvg(source);
  if (!sanitized.ok) return sanitized;
  const encoded = bytesToBase64(
    textEncoder.encode(sanitized.value.svg.content),
  );
  const content = `data:image/svg+xml;base64,${encoded}`;
  const bytes = textEncoder.encode(content).byteLength;
  if (bytes > maximumSvgOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "SVG Data URI cannot exceed 4 MiB.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      mode: "data-uri",
      changedBySanitization: sanitized.value.changed,
      artifact: {
        schemaVersion: 1,
        content,
        fileName: "svg-data-uri.txt",
        mediaType: "text/plain;charset=utf-8",
        bytes,
      },
      analysis: sanitized.value.analysis,
      diagnostics: sanitized.value.diagnostics,
    },
  };
}

export function createSvgPngPlan(
  source: unknown,
  width: number,
  height: number,
): ToolExecutionResult<SvgPngPlan> {
  if (!validDimension(width))
    return fail(
      "INVALID_INPUT",
      `PNG width must be an integer from 1 to ${maximumSvgRasterDimension}.`,
      "width",
    );
  if (!validDimension(height))
    return fail(
      "INVALID_INPUT",
      `PNG height must be an integer from 1 to ${maximumSvgRasterDimension}.`,
      "height",
    );
  if (width * height > maximumSvgRasterPixels)
    return fail(
      "LIMIT_EXCEEDED",
      `PNG output cannot exceed ${maximumSvgRasterPixels} pixels.`,
      "dimensions",
    );
  const sanitized = sanitizeSvg(source);
  if (!sanitized.ok) return sanitized;
  const problems: string[] = [];
  const document = new DOMParser({
    onError(level) {
      problems.push(level);
    },
  }).parseFromString(sanitized.value.svg.content, "application/xml");
  const root = document.documentElement;
  if (problems.length > 0 || !root)
    return fail("INVALID_INPUT", "Sanitized SVG cannot be rasterized.", "svg");
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  const svg = `${new XMLSerializer().serializeToString(document)}\n`;
  if (textEncoder.encode(svg).byteLength > maximumSvgOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Rasterization SVG cannot exceed 4 MiB.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      mode: "png",
      svg,
      width,
      height,
      changedBySanitization: sanitized.value.changed,
      analysis: sanitized.value.analysis,
      diagnostics: sanitized.value.diagnostics,
    },
  };
}
