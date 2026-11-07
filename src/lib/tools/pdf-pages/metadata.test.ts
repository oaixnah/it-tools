import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import {
  browserPdfMetadataInspectRuntime,
  executePdfMetadataInspect,
} from "./metadata";
import {
  maximumPdfFileBytes,
  type PdfMetadataInspectRuntime,
  type PdfMetadataReport,
} from "./types";

function file(contents = "%PDF-1.7 metadata") {
  return new File([contents], "private.pdf", { type: "application/pdf" });
}

const report: PdfMetadataReport = {
  schemaVersion: 1,
  pageCount: 2,
  title: "Quarterly Plan",
  author: "Private Author",
  subject: null,
  keywords: "internal, plan",
  creator: "Writer",
  producer: "PDF Engine",
  creationDate: "2024-01-02T03:04:05.000Z",
  modificationDate: null,
  hasXmpMetadata: false,
};

describe("executePdfMetadataInspect", () => {
  it("returns a deterministic JSON report and fixed name", async () => {
    const runtime: PdfMetadataInspectRuntime = {
      inspect: vi.fn(async () => report),
    };
    const result = await executePdfMetadataInspect(file(), runtime);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.fileName).toBe("pdf-metadata-report.json");
    expect(JSON.parse(result.value.reportJson)).toEqual(report);
    expect(result.value.reportJson).toMatch(/\n$/u);
    expect(result.value.outputBytes).toBe(
      new TextEncoder().encode(result.value.reportJson).byteLength,
    );
  });

  it.each([
    [new File([], "empty.pdf"), "EMPTY_INPUT"],
    [new File(["plain text"], "fake.pdf"), "INVALID_INPUT"],
    [
      new File([new Uint8Array(maximumPdfFileBytes + 1)], "large.pdf"),
      "LIMIT_EXCEEDED",
    ],
  ])("rejects invalid file input", async (input, code) => {
    const result = await executePdfMetadataInspect(input, {
      inspect: vi.fn(async () => report),
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe(code);
    expect(result.error.path).toBe("file");
  });

  it("maps parser failures and invalid worker reports", async () => {
    const malformed = await executePdfMetadataInspect(file(), {
      inspect: vi.fn(async () => {
        throw new Error("encrypted");
      }),
    });
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) expect(malformed.error.path).toBe("file");

    const invalid = await executePdfMetadataInspect(file(), {
      inspect: vi.fn(async () => ({ ...report, pageCount: 0 })),
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error.path).toBe("worker");
  });

  it("rejects PDFs beyond the shared page ceiling", async () => {
    const result = await executePdfMetadataInspect(file(), {
      inspect: vi.fn(async () => ({ ...report, pageCount: 2_001 })),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("LIMIT_EXCEEDED");
  });
});

describe("browserPdfMetadataInspectRuntime", () => {
  it("reads standard document information without mutating it", async () => {
    const document = await PDFDocument.create({ updateMetadata: false });
    document.addPage([200, 300]);
    document.setTitle("Local title");
    document.setAuthor("Local author");
    document.setCreationDate(new Date("2024-01-02T03:04:05.000Z"));
    const bytes = await document.save();
    const inspected = await browserPdfMetadataInspectRuntime.inspect(bytes);
    expect(inspected).toMatchObject({
      pageCount: 1,
      title: "Local title",
      author: "Local author",
      creationDate: "2024-01-02T03:04:05.000Z",
      hasXmpMetadata: false,
    });
    expect(bytes.slice(0, 5)).toEqual(new TextEncoder().encode("%PDF-"));
  });
});
