import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
} from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import {
  browserPdfTextWatermarkRuntime,
  executePdfTextWatermark,
  validatePdfTextWatermarkOptions,
} from "./text-watermark";
import type { PdfTextWatermarkOptions, PdfTextWatermarkRuntime } from "./types";

const options: PdfTextWatermarkOptions = {
  text: "INTERNAL REVIEW",
  fontSize: 48,
  opacity: 0.2,
  color: "#64748b",
  rotation: -45,
};

function file(contents = "%PDF-1.7 watermark") {
  return new File([contents], "source.pdf", { type: "application/pdf" });
}

function decodedPageContents(document: PDFDocument, pageIndex: number) {
  const contents = document.getPage(pageIndex).node.Contents();
  const streams =
    contents instanceof PDFArray
      ? Array.from({ length: contents.size() }, (_, index) =>
          contents.lookup(index, PDFRawStream),
        )
      : contents instanceof PDFRawStream
        ? [contents]
        : [];
  return streams
    .map((stream) =>
      new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode()),
    )
    .join("\n");
}

describe("validatePdfTextWatermarkOptions", () => {
  it("normalizes a valid six-digit color", () => {
    expect(validatePdfTextWatermarkOptions(options)).toEqual({
      ok: true,
      value: { ...options, color: "#64748B" },
    });
  });

  it("rejects empty, non-ASCII, long, and unsupported style values", () => {
    const candidates: PdfTextWatermarkOptions[] = [
      { ...options, text: "" },
      { ...options, text: "机密" },
      { ...options, text: "x".repeat(121) },
      { ...options, fontSize: 36 as 48 },
      { ...options, opacity: 0.4 as 0.2 },
      { ...options, color: "red" },
      { ...options, rotation: 90 as 0 },
    ];
    for (const candidate of candidates)
      expect(validatePdfTextWatermarkOptions(candidate).ok).toBe(false);
  });
});

describe("executePdfTextWatermark", () => {
  it("returns a fixed PDF result", async () => {
    const runtime: PdfTextWatermarkRuntime = {
      watermark: vi.fn(async () => ({
        bytes: new TextEncoder().encode("%PDF-watermarked"),
        pageCount: 2,
      })),
    };
    const result = await executePdfTextWatermark(file(), options, runtime);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      schemaVersion: 1,
      pageCount: 2,
      fileName: "watermarked.pdf",
    });
  });

  it("rejects invalid files and runtime metadata", async () => {
    const throwing: PdfTextWatermarkRuntime = {
      watermark: vi.fn(async () => {
        throw new Error("malformed");
      }),
    };
    for (const input of [new File([], "empty.pdf"), file("text")])
      expect((await executePdfTextWatermark(input, options, throwing)).ok).toBe(
        false,
      );
    expect((await executePdfTextWatermark(file(), options, throwing)).ok).toBe(
      false,
    );
    const invalid = await executePdfTextWatermark(file(), options, {
      watermark: vi.fn(async () => ({
        bytes: new Uint8Array([1]),
        pageCount: 0,
      })),
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error.path).toBe("worker");
  });
});

describe("browserPdfTextWatermarkRuntime", () => {
  it("centers text inside a page whose MediaBox origin is not zero", async () => {
    const source = await PDFDocument.create({ updateMetadata: false });
    source.addPage([100, 100]).setMediaBox(100, 200, 100, 100);
    const watermarked = await browserPdfTextWatermarkRuntime.watermark(
      await source.save(),
      { ...options, text: "X", fontSize: 24, rotation: 0 },
    );
    const output = await PDFDocument.load(watermarked.bytes, {
      updateMetadata: false,
    });
    const content = decodedPageContents(output, 0);
    const match = /1 0 0 1 ([\d.-]+) ([\d.-]+) Tm/u.exec(content);
    expect(match).not.toBeNull();
    const x = Number(match![1]);
    const y = Number(match![2]);
    expect(x).toBeGreaterThanOrEqual(100);
    expect(x).toBeLessThanOrEqual(200);
    expect(y).toBeGreaterThanOrEqual(200);
    expect(y).toBeLessThanOrEqual(300);
  });

  it("writes centered Helvetica text to every real PDF page", async () => {
    const source = await PDFDocument.create({ updateMetadata: false });
    source.addPage([300, 400]);
    source.addPage([600, 300]);
    const watermarked = await browserPdfTextWatermarkRuntime.watermark(
      await source.save(),
      options,
    );
    expect(watermarked.pageCount).toBe(2);
    const output = await PDFDocument.load(watermarked.bytes, {
      updateMetadata: false,
    });
    expect(output.getPageCount()).toBe(2);
    for (let index = 0; index < output.getPageCount(); index += 1) {
      const page = output.getPage(index);
      const content = decodedPageContents(output, index);
      expect(content).toContain("494E5445524E414C20524556494557");
      expect(content).toContain(
        "0.39215686274509803 0.4549019607843137 0.5450980392156862 rg",
      );
      expect(content).toContain("0.7071067811865476 -0.7071067811865475");
      const resources = page.node.Resources();
      const fonts = resources?.lookup(PDFName.of("Font"), PDFDict);
      const graphicsStates = resources?.lookup(
        PDFName.of("ExtGState"),
        PDFDict,
      );
      expect(fonts?.keys().length).toBeGreaterThan(0);
      expect(graphicsStates?.keys().length).toBeGreaterThan(0);
      const stateName = graphicsStates?.keys()[0];
      const state =
        stateName && graphicsStates
          ? graphicsStates.lookup(stateName, PDFDict)
          : undefined;
      expect(state?.lookup(PDFName.of("ca"), PDFNumber).asNumber()).toBeCloseTo(
        0.2,
      );
    }
  });
});
