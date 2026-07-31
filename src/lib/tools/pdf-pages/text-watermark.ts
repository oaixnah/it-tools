import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";

import type { ToolExecutionResult } from "@/lib/tools/types";
import { containsPdfHeader, createPdfBlob, pdfFail } from "./common";
import {
  maximumPdfFileBytes,
  maximumPdfOutputBytes,
  maximumPdfPages,
  maximumPdfWatermarkTextCharacters,
  pdfTextWatermarkFontSizes,
  pdfTextWatermarkOpacities,
  pdfTextWatermarkRotations,
  type PdfTextWatermarkOptions,
  type PdfTextWatermarkResult,
  type PdfTextWatermarkRuntime,
} from "./types";

const printableAsciiPattern = /^[\x20-\x7e]+$/u;
const colorPattern = /^#[0-9A-Fa-f]{6}$/u;

export function validatePdfTextWatermarkOptions(
  options: PdfTextWatermarkOptions,
): ToolExecutionResult<PdfTextWatermarkOptions> {
  if (typeof options.text !== "string" || options.text.length === 0)
    return pdfFail("EMPTY_INPUT", "Enter watermark text.", "text");
  if (
    options.text.length > maximumPdfWatermarkTextCharacters ||
    !printableAsciiPattern.test(options.text)
  )
    return pdfFail(
      "INVALID_INPUT",
      "Watermark text must contain 1–120 printable ASCII characters.",
      "text",
    );
  if (!pdfTextWatermarkFontSizes.includes(options.fontSize))
    return pdfFail(
      "INVALID_INPUT",
      "Choose a supported font size.",
      "fontSize",
    );
  if (!pdfTextWatermarkOpacities.includes(options.opacity))
    return pdfFail("INVALID_INPUT", "Choose a supported opacity.", "opacity");
  if (typeof options.color !== "string" || !colorPattern.test(options.color))
    return pdfFail(
      "INVALID_INPUT",
      "Enter a six-digit HEX color such as #64748B.",
      "color",
    );
  if (!pdfTextWatermarkRotations.includes(options.rotation))
    return pdfFail("INVALID_INPUT", "Choose a supported rotation.", "rotation");
  return {
    ok: true,
    value: { ...options, color: options.color.toUpperCase() },
  };
}

export async function executePdfTextWatermark(
  file: File,
  options: PdfTextWatermarkOptions,
  runtime: PdfTextWatermarkRuntime,
): Promise<ToolExecutionResult<PdfTextWatermarkResult>> {
  if (!(file instanceof Blob) || file.size === 0)
    return pdfFail("EMPTY_INPUT", "Choose a non-empty PDF file.", "file");
  if (file.size > maximumPdfFileBytes)
    return pdfFail("LIMIT_EXCEEDED", "The PDF must not exceed 25 MiB.", "file");
  const validated = validatePdfTextWatermarkOptions(options);
  if (!validated.ok) return validated;
  const prefix = new Uint8Array(await file.slice(0, 1_024).arrayBuffer());
  if (!containsPdfHeader(prefix))
    return pdfFail(
      "INVALID_INPUT",
      "The selected file does not contain a PDF header.",
      "file",
    );
  let watermarked;
  try {
    watermarked = await runtime.watermark(
      new Uint8Array(await file.arrayBuffer()),
      validated.value,
    );
  } catch {
    return pdfFail(
      "INVALID_INPUT",
      "The PDF is malformed, encrypted, or uses an unsupported structure.",
      "file",
    );
  }
  if (!Number.isInteger(watermarked.pageCount) || watermarked.pageCount < 1)
    return pdfFail(
      "INTERNAL_ERROR",
      "The PDF watermarker returned invalid page metadata.",
      "worker",
    );
  if (watermarked.pageCount > maximumPdfPages)
    return pdfFail(
      "LIMIT_EXCEEDED",
      "The PDF must not exceed 2,000 pages.",
      "file",
    );
  if (
    watermarked.bytes.byteLength === 0 ||
    watermarked.bytes.byteLength > maximumPdfOutputBytes
  )
    return pdfFail(
      "LIMIT_EXCEEDED",
      "The watermarked PDF exceeds the 100 MiB output limit.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      blob: createPdfBlob(watermarked.bytes),
      pageCount: watermarked.pageCount,
      outputBytes: watermarked.bytes.byteLength,
      fileName: "watermarked.pdf",
    },
  };
}

function parseHexColor(color: string) {
  return rgb(
    Number.parseInt(color.slice(1, 3), 16) / 255,
    Number.parseInt(color.slice(3, 5), 16) / 255,
    Number.parseInt(color.slice(5, 7), 16) / 255,
  );
}

export const browserPdfTextWatermarkRuntime: PdfTextWatermarkRuntime = {
  async watermark(sourceBytes, options) {
    const document = await PDFDocument.load(sourceBytes, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
    const pageCount = document.getPageCount();
    const font = await document.embedFont(StandardFonts.Helvetica);
    const textWidth = font.widthOfTextAtSize(options.text, options.fontSize);
    const textHeight = font.heightAtSize(options.fontSize, {
      descender: false,
    });
    const radians = (options.rotation * Math.PI) / 180;
    const centerX =
      (textWidth / 2) * Math.cos(radians) -
      (textHeight / 2) * Math.sin(radians);
    const centerY =
      (textWidth / 2) * Math.sin(radians) +
      (textHeight / 2) * Math.cos(radians);
    for (const page of document.getPages()) {
      const { width, height } = page.getSize();
      page.drawText(options.text, {
        x: width / 2 - centerX,
        y: height / 2 - centerY,
        size: options.fontSize,
        font,
        color: parseHexColor(options.color),
        opacity: options.opacity,
        rotate: degrees(options.rotation),
      });
    }
    return { bytes: await document.save(), pageCount };
  },
};
