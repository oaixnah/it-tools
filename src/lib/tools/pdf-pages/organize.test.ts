import { degrees, PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import {
  browserPdfOrganizeRuntime,
  executePdfOrganize,
  parsePdfPageInstructions,
} from "./organize";
import type { PdfOrganizeRuntime } from "./types";

async function sourcePdf() {
  const document = await PDFDocument.create();
  document.addPage([101, 201]);
  document.addPage([102, 202]).setRotation(degrees(90));
  document.addPage([103, 203]);
  return new File([await document.save()], "source.pdf", {
    type: "application/pdf",
  });
}

describe("parsePdfPageInstructions", () => {
  it("preserves declarations, descending ranges, duplicates, and rotations", () => {
    expect(parsePdfPageInstructions("3@90,1-2@180,1", 3)).toEqual({
      ok: true,
      value: [
        { sourcePage: 3, rotation: 90 },
        { sourcePage: 1, rotation: 180 },
        { sourcePage: 2, rotation: 180 },
        { sourcePage: 1, rotation: 0 },
      ],
    });
    expect(parsePdfPageInstructions("3-1@270", 3)).toMatchObject({
      ok: true,
      value: [
        { sourcePage: 3, rotation: 270 },
        { sourcePage: 2, rotation: 270 },
        { sourcePage: 1, rotation: 270 },
      ],
    });
  });

  it.each(["", "1,,2", "0", "4", "1@45", "1-2@-90", "9007199254740992"])(
    "rejects invalid instructions %j",
    (instructions) => {
      expect(parsePdfPageInstructions(instructions, 3).ok).toBe(false);
    },
  );

  it("normalizes negative source rotations", async () => {
    const document = await PDFDocument.create();
    document.addPage([100, 100]).setRotation(degrees(-90));
    const file = new File([await document.save()], "negative.pdf", {
      type: "application/pdf",
    });
    const result = await executePdfOrganize(
      file,
      "1",
      browserPdfOrganizeRuntime,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.pages[0]?.outputRotation).toBe(270);
    }
  });

  it("enforces the expanded page limit", () => {
    expect(parsePdfPageInstructions("1-3", 3, 2)).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "instructions" },
    });
  });
});

describe("executePdfOrganize", () => {
  it("reorders, rotates, duplicates, and omits pages in a real PDF", async () => {
    const result = await executePdfOrganize(
      await sourcePdf(),
      "3@90,1-2@180,1",
      browserPdfOrganizeRuntime,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      schemaVersion: 1,
      sourcePageCount: 3,
      outputPageCount: 4,
      fileName: "organized-pages.pdf",
      pages: [
        { sourcePage: 3, rotation: 90, outputRotation: 90 },
        { sourcePage: 1, rotation: 180, outputRotation: 180 },
        { sourcePage: 2, rotation: 180, outputRotation: 270 },
        { sourcePage: 1, rotation: 0, outputRotation: 0 },
      ],
    });
    const output = await PDFDocument.load(
      await result.value.blob.arrayBuffer(),
    );
    expect(output.getPages().map((page) => page.getSize())).toEqual([
      { width: 103, height: 203 },
      { width: 101, height: 201 },
      { width: 102, height: 202 },
      { width: 101, height: 201 },
    ]);
    expect(output.getPages().map((page) => page.getRotation().angle)).toEqual([
      90, 180, 270, 0,
    ]);
  });

  it("rejects empty, oversized, non-PDF, and malformed inputs", async () => {
    const runtime: PdfOrganizeRuntime = {
      organize: async () => ({
        bytes: new Uint8Array([1]),
        sourcePageCount: 1,
        pages: [{ sourcePage: 1, rotation: 0, outputRotation: 0 }],
      }),
    };
    await expect(
      executePdfOrganize(new File([], "empty.pdf"), "1", runtime),
    ).resolves.toMatchObject({ ok: false, error: { code: "EMPTY_INPUT" } });
    await expect(
      executePdfOrganize(
        new File([new Uint8Array(25 * 1024 * 1024 + 1)], "large.pdf"),
        "1",
        runtime,
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "file" },
    });
    await expect(
      executePdfOrganize(new File(["plain"], "plain.pdf"), "1", runtime),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "file" },
    });
    await expect(
      executePdfOrganize(
        new File(["%PDF-bad"], "bad.pdf"),
        "1",
        browserPdfOrganizeRuntime,
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "file" },
    });
  });

  it("rejects invalid worker metadata and output limits", async () => {
    const file = new File(["%PDF-1.7"], "source.pdf");
    await expect(
      executePdfOrganize(file, "1", {
        organize: async () => ({
          bytes: new Uint8Array([1]),
          sourcePageCount: 1,
          pages: [{ sourcePage: 2, rotation: 0, outputRotation: 0 }],
        }),
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
    await expect(
      executePdfOrganize(file, "1", {
        organize: async () => ({
          bytes: new Uint8Array(100 * 1024 * 1024 + 1),
          sourcePageCount: 1,
          pages: [{ sourcePage: 1, rotation: 0, outputRotation: 0 }],
        }),
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "output" },
    });
  });
});
