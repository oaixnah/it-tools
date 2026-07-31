import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import {
  browserPdfExtractRuntime,
  executePdfExtract,
  parsePdfPageSelection,
} from "./extract";
import {
  maximumPdfFileBytes,
  maximumPdfOutputBytes,
  type PdfExtractRuntime,
} from "./types";

async function pdfFile(pages = 5) {
  const document = await PDFDocument.create();
  for (let index = 1; index <= pages; index += 1)
    document.addPage([100 + index, 200 + index]);
  return new File([await document.save()], "source.pdf", {
    type: "application/pdf",
  });
}

function runtime(patch: Partial<PdfExtractRuntime> = {}): PdfExtractRuntime {
  return {
    extract: vi.fn(async () => ({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      sourcePageCount: 5,
      selectedPages: [1],
    })),
    ...patch,
  };
}

describe("PDF page extractor", () => {
  it("parses single, ascending, descending, and duplicate page selections", () => {
    expect(parsePdfPageSelection("5-3, 1, 1, 2-3", 5)).toEqual({
      ok: true,
      value: [5, 4, 3, 1, 1, 2, 3],
    });
  });

  it.each([
    ["", "EMPTY_INPUT", "selection"],
    ["1,,2", "INVALID_INPUT", "selection.1"],
    ["0", "INVALID_INPUT", "selection.0"],
    ["1.5", "INVALID_INPUT", "selection.0"],
    ["6", "INVALID_INPUT", "selection.0"],
  ])("rejects invalid selection %j", (selection, code, path) => {
    expect(parsePdfPageSelection(selection, 5)).toMatchObject({
      ok: false,
      error: { code, path },
    });
  });

  it("limits expanded output pages", () => {
    expect(parsePdfPageSelection("1-4", 5, 3)).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "selection" },
    });
  });

  it("extracts pages in declared order with duplicates", async () => {
    const result = await executePdfExtract(
      await pdfFile(),
      "5-3,1,1",
      browserPdfExtractRuntime,
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        schemaVersion: 1,
        sourcePageCount: 5,
        extractedPageCount: 5,
        selectedPages: [5, 4, 3, 1, 1],
        fileName: "extracted-pages.pdf",
      },
    });
    if (!result.ok) return;
    expect(result.value.blob.type).toBe("application/pdf");
    const output = await PDFDocument.load(
      await result.value.blob.arrayBuffer(),
    );
    expect(output.getPages().map((page) => page.getSize())).toEqual([
      { width: 105, height: 205 },
      { width: 104, height: 204 },
      { width: 103, height: 203 },
      { width: 101, height: 201 },
      { width: 101, height: 201 },
    ]);
  });

  it("rejects empty, oversized, non-PDF, malformed, and out-of-range input", async () => {
    expect(
      await executePdfExtract(new File([], "empty.pdf"), "1", runtime()),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "file" },
    });
    const oversized = new File(["%PDF-1.7"], "large.pdf");
    Object.defineProperty(oversized, "size", {
      configurable: true,
      value: maximumPdfFileBytes + 1,
    });
    expect(await executePdfExtract(oversized, "1", runtime())).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "file" },
    });
    expect(
      await executePdfExtract(new File(["no"], "bad.pdf"), "1", runtime()),
    ).toMatchObject({ ok: false, error: { path: "file" } });
    expect(
      await executePdfExtract(
        new File(["%PDF-broken"], "bad.pdf"),
        "1",
        browserPdfExtractRuntime,
      ),
    ).toMatchObject({ ok: false, error: { path: "file" } });
    expect(
      await executePdfExtract(await pdfFile(), "9", browserPdfExtractRuntime),
    ).toMatchObject({ ok: false, error: { path: "selection.0" } });
  });

  it("rejects invalid runtime metadata and oversized output", async () => {
    const file = await pdfFile();
    expect(
      await executePdfExtract(
        file,
        "1",
        runtime({
          extract: vi.fn(async () => ({
            bytes: new Uint8Array([1]),
            sourcePageCount: 5,
            selectedPages: [6],
          })),
        }),
      ),
    ).toMatchObject({ ok: false, error: { path: "worker" } });
    expect(
      await executePdfExtract(
        file,
        "1",
        runtime({
          extract: vi.fn(async () => ({
            bytes: {
              byteLength: maximumPdfOutputBytes + 1,
            } as Uint8Array,
            sourcePageCount: 5,
            selectedPages: [1],
          })),
        }),
      ),
    ).toMatchObject({ ok: false, error: { path: "output" } });
  });
});
