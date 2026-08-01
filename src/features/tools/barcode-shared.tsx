"use client";

import * as React from "react";

import type { GeneratedBarcode } from "@/lib/tools/barcode/types";
import { maximumBarcodePngBytes } from "@/lib/tools/barcode/transform";
import { downloadText } from "./text/text-tool-shared";

export function useBarcodeSvgPreviewUrl(svg: string | null | undefined) {
  const [url, setUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!svg) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(
      new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
    );
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [svg]);
  return url;
}

export function downloadBarcodeSvg(barcode: GeneratedBarcode) {
  downloadText(barcode.svg, barcode.svgFileName, "image/svg+xml;charset=utf-8");
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not rasterize barcode SVG."));
    image.src = url;
  });
}

function canvasToPng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not encode barcode PNG."));
    }, "image/png");
  });
}

export async function downloadBarcodePng(barcode: GeneratedBarcode) {
  const svgUrl = URL.createObjectURL(
    new Blob([barcode.svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const image = await loadImage(svgUrl);
    const canvas = document.createElement("canvas");
    canvas.width = barcode.width;
    canvas.height = barcode.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    context.drawImage(image, 0, 0, barcode.width, barcode.height);
    const png = await canvasToPng(canvas);
    if (png.size > maximumBarcodePngBytes)
      throw new Error("Generated PNG exceeds the 8 MiB output limit.");
    const pngUrl = URL.createObjectURL(png);
    const anchor = document.createElement("a");
    anchor.href = pngUrl;
    anchor.download = barcode.pngFileName;
    anchor.click();
    URL.revokeObjectURL(pngUrl);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
