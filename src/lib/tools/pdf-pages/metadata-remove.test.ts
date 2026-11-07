import { PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import { browserPdfMetadataInspectRuntime } from "./metadata";
import {
  browserPdfMetadataRemoveRuntime,
  executePdfMetadataRemove,
} from "./metadata-remove";
import type { PdfMetadataRemoveRuntime } from "./types";

function file(contents = "%PDF-1.7 metadata") {
  return new File([contents], "private.pdf", { type: "application/pdf" });
}

describe("executePdfMetadataRemove", () => {
  it("returns a fixed PDF result and validates runtime metadata", async () => {
    const runtime: PdfMetadataRemoveRuntime = {
      remove: vi.fn(async () => ({
        bytes: new TextEncoder().encode("%PDF-cleared"),
        pageCount: 2,
        removedInfo: true,
        removedXmpMetadata: true,
      })),
    };
    const result = await executePdfMetadataRemove(file(), runtime);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.fileName).toBe("metadata-cleared.pdf");
    expect(result.value).toMatchObject({
      pageCount: 2,
      removedInfo: true,
      removedXmpMetadata: true,
    });
  });

  it("rejects empty, fake, malformed, and invalid runtime input", async () => {
    const runtime: PdfMetadataRemoveRuntime = {
      remove: vi.fn(async () => {
        throw new Error("malformed");
      }),
    };
    for (const input of [
      new File([], "empty.pdf"),
      new File(["text"], "fake.pdf"),
    ]) {
      const result = await executePdfMetadataRemove(input, runtime);
      expect(result.ok).toBe(false);
    }
    const malformed = await executePdfMetadataRemove(file(), runtime);
    expect(malformed.ok).toBe(false);
    const invalid = await executePdfMetadataRemove(file(), {
      remove: vi.fn(async () => ({
        bytes: new Uint8Array([1]),
        pageCount: 0,
        removedInfo: true,
        removedXmpMetadata: false,
      })),
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error.path).toBe("worker");
  });
});

describe("browserPdfMetadataRemoveRuntime", () => {
  it("removes the Info dictionary and catalog XMP from real output", async () => {
    const document = await PDFDocument.create({ updateMetadata: false });
    document.addPage([200, 300]);
    document.setTitle("PRIVATE_METADATA_MARKER");
    document.setAuthor("Private author");
    const xmp = document.context.stream(
      new TextEncoder().encode("<x:xmpmeta>PRIVATE_XMP_MARKER</x:xmpmeta>"),
      { Type: "Metadata", Subtype: "XML" },
    );
    document.catalog.set(
      PDFName.of("Metadata"),
      document.context.register(xmp),
    );
    const removed = await browserPdfMetadataRemoveRuntime.remove(
      await document.save(),
    );
    expect(removed).toMatchObject({
      pageCount: 1,
      removedInfo: true,
      removedXmpMetadata: true,
    });
    const inspected = await browserPdfMetadataInspectRuntime.inspect(
      removed.bytes,
    );
    expect(inspected).toMatchObject({
      title: null,
      author: null,
      hasXmpMetadata: false,
    });
    const output = new TextDecoder("latin1").decode(removed.bytes);
    expect(output).not.toContain("PRIVATE_METADATA_MARKER");
    expect(output).not.toContain("PRIVATE_XMP_MARKER");
  });
});
