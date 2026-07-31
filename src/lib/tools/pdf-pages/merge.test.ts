import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import { browserPdfMergeRuntime, executePdfMerge } from "./merge";
import {
  maximumPdfFileBytes,
  maximumPdfFiles,
  maximumPdfOutputBytes,
  maximumPdfPages,
  type PdfMergeRuntime,
} from "./types";

async function pdfFile(name: string, pages = 1) {
  const document = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1)
    document.addPage([200 + index, 300 + index]);
  return new File([await document.save()], name, { type: "application/pdf" });
}

function declaredSize(file: File, size: number) {
  Object.defineProperty(file, "size", { configurable: true, value: size });
  return file;
}

function runtime(patch: Partial<PdfMergeRuntime> = {}): PdfMergeRuntime {
  return {
    merge: vi.fn(async (sources) => ({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      pageCounts: sources.map(() => 1),
    })),
    ...patch,
  };
}

describe("PDF merger", () => {
  it("merges valid PDFs in source and page order", async () => {
    const result = await executePdfMerge(
      [await pdfFile("one.pdf", 2), await pdfFile("two.pdf", 1)],
      browserPdfMergeRuntime,
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        schemaVersion: 1,
        sourceFileCount: 2,
        pageCount: 3,
        fileName: "merged.pdf",
      },
    });
    if (!result.ok) return;
    expect(result.value.blob.type).toBe("application/pdf");
    const output = await PDFDocument.load(
      await result.value.blob.arrayBuffer(),
    );
    expect(output.getPageCount()).toBe(3);
    expect(output.getPages().map((page) => page.getSize())).toEqual([
      { width: 200, height: 300 },
      { width: 201, height: 301 },
      { width: 200, height: 300 },
    ]);
    expect(output.getProducer()).toContain("pdf-lib");
  });

  it("rejects empty, single, excessive, non-PDF, malformed, and empty-page input", async () => {
    expect(await executePdfMerge([], runtime())).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "files" },
    });
    expect(
      await executePdfMerge([await pdfFile("one.pdf")], runtime()),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "files" },
    });
    const many = Array.from(
      { length: maximumPdfFiles + 1 },
      (_, index) =>
        new File(["%PDF-1.7"], `${index}.pdf`, { type: "application/pdf" }),
    );
    expect(await executePdfMerge(many, runtime())).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "files" },
    });
    expect(
      await executePdfMerge(
        [new File(["not pdf"], "bad.pdf"), new File(["%PDF-1.7"], "okay.pdf")],
        runtime(),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "files.0" },
    });
    expect(
      await executePdfMerge(
        [
          new File(["%PDF-broken"], "bad.pdf"),
          new File(["%PDF-broken"], "also-bad.pdf"),
        ],
        browserPdfMergeRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "files" },
    });
    expect(
      await executePdfMerge(
        [await pdfFile("one.pdf"), await pdfFile("two.pdf")],
        runtime({
          merge: vi.fn(async () => ({
            bytes: new Uint8Array([1]),
            pageCounts: [1, 0],
          })),
        }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "worker" },
    });
  });

  it("enforces per-file, total, page, and output limits", async () => {
    const first = new File(["%PDF-1.7"], "first.pdf");
    const second = new File(["%PDF-1.7"], "second.pdf");
    expect(
      await executePdfMerge(
        [declaredSize(first, maximumPdfFileBytes + 1), second],
        runtime(),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "files.0" },
    });
    const totalFiles = Array.from({ length: 4 }, (_, index) =>
      declaredSize(new File(["%PDF-1.7"], `${index}.pdf`), maximumPdfFileBytes),
    );
    expect(await executePdfMerge(totalFiles, runtime())).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "files" },
    });

    const files = [await pdfFile("one.pdf"), await pdfFile("two.pdf")];
    expect(
      await executePdfMerge(
        files,
        runtime({
          merge: vi.fn(async () => ({
            bytes: new Uint8Array([1]),
            pageCounts: [maximumPdfPages, 1],
          })),
        }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "pages" },
    });
    expect(
      await executePdfMerge(
        files,
        runtime({
          merge: vi.fn(async () => ({
            bytes: {
              byteLength: maximumPdfOutputBytes + 1,
            } as Uint8Array,
            pageCounts: [1, 1],
          })),
        }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "output" },
    });
  });
});
