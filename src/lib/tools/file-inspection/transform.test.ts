import { describe, expect, it } from "vitest";

import { inspectFileType } from "./transform";

const encoder = new TextEncoder();

function inspect(
  head: Uint8Array,
  {
    name = "sample.bin",
    mime = "",
    size = head.byteLength,
  }: { name?: string; mime?: string; size?: number } = {},
) {
  const result = inspectFileType({
    fileName: name,
    declaredMime: mime,
    fileSize: size,
    head,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function joined(...values: (string | number[])[]) {
  return Uint8Array.from(
    values.flatMap((value) =>
      typeof value === "string" ? [...encoder.encode(value)] : value,
    ),
  );
}

describe("inspectFileType", () => {
  const cases = [
    ["png", joined([0x89], "PNG\r\n\x1a\n")],
    ["jpeg", joined([0xff, 0xd8, 0xff, 0xe0])],
    ["gif", joined("GIF89a")],
    ["webp", joined("RIFF", [0, 0, 0, 0], "WEBP")],
    ["bmp", joined("BM")],
    ["tiff", joined([0x49, 0x49, 0x2a, 0])],
    ["ico", joined([0, 0, 1, 0])],
    ["pdf", joined("%PDF-1.7")],
    ["zip", joined("PK", [3, 4])],
    ["gzip", joined([0x1f, 0x8b, 8])],
    ["7z", joined([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])],
    ["rar", joined("Rar!", [0x1a, 7, 1, 0])],
    ["mp3", joined("ID3")],
    ["flac", joined("fLaC")],
    ["ogg", joined("OggS")],
    ["midi", joined("MThd")],
    ["woff", joined("wOFF")],
    ["woff2", joined("wOF2")],
    ["ttf", joined([0, 1, 0, 0])],
    ["otf", joined("OTTO")],
    ["elf", joined([0x7f], "ELF")],
    ["mach-o", joined([0xfe, 0xed, 0xfa, 0xcf])],
    ["sqlite", joined("SQLite format 3\0")],
    ["wasm", joined([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0])],
  ] as const;

  it.each(cases)("detects the %s family", (typeId, head) => {
    expect(inspect(head).report.magic.matches[0]?.typeId).toBe(typeId);
  });

  it("prioritizes specialized RIFF and ISO BMFF formats", () => {
    expect(
      inspect(joined("RIFF", [0, 0, 0, 0], "WAVE")).report.magic.matches[0]
        ?.typeId,
    ).toBe("wav");
    expect(
      inspect(joined([0, 0, 0, 24], "ftyp", "avif", [0, 0, 0, 0], "mif1"))
        .report.magic.matches[0]?.typeId,
    ).toBe("avif");
    expect(
      inspect(joined([0, 0, 0, 24], "ftyp", "zzzz")).report.magic.matches[0]
        ?.typeId,
    ).toBe("iso-bmff");
  });

  it("detects TAR and PE signatures at structural offsets", () => {
    const tar = new Uint8Array(512);
    tar.set(encoder.encode("ustar"), 257);
    expect(inspect(tar).report.magic.matches[0]?.typeId).toBe("tar");

    const pe = new Uint8Array(128);
    pe.set(encoder.encode("MZ"), 0);
    new DataView(pe.buffer).setUint32(0x3c, 80, true);
    pe.set(encoder.encode("PE\0\0"), 80);
    expect(inspect(pe).report.magic.matches[0]?.typeId).toBe("pe");
  });

  it("reports matched, conflicting, magic-only, and unverified claims", () => {
    const png = joined([0x89], "PNG\r\n\x1a\n");
    expect(
      inspect(png, { name: "a.png", mime: "image/png" }).report.consistency,
    ).toBe("matched");
    const conflict = inspect(png, { name: "private.jpg", mime: "image/jpeg" });
    expect(conflict.report.consistency).toBe("conflict");
    expect(conflict.report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "CLAIM_CONFLICT" }),
    );
    expect(inspect(png).report.consistency).toBe("magic-only");
    expect(
      inspect(joined("plain text"), {
        name: "note.pdf",
        mime: "application/pdf",
      }).report.consistency,
    ).toBe("unverified");
  });

  it("returns stable diagnostics for empty, unknown, truncated, and ambiguous input", () => {
    expect(inspect(new Uint8Array()).report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "EMPTY_FILE" }),
    );
    expect(inspect(joined("not magic")).report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "UNKNOWN_SIGNATURE" }),
    );
    expect(
      inspect(joined([0x89, 0x50]), { size: 100 }).report.diagnostics,
    ).toContainEqual(expect.objectContaining({ code: "TRUNCATED_SIGNATURE" }));

    const polyglot = new Uint8Array(512);
    polyglot.set(joined([0x89], "PNG\r\n\x1a\n"));
    polyglot.set(encoder.encode("ustar"), 257);
    expect(inspect(polyglot).report.consistency).toBe("ambiguous");
  });

  it("does not serialize the file name, timestamps, or raw bytes", () => {
    const value = inspect(joined("%PDF-1.7"), {
      name: "private-client-name.pdf",
      mime: "application/pdf",
    });
    expect(value.report.extension.value).toBe(".pdf");
    expect(value.reportJson).not.toContain("private-client-name");
    expect(value.reportJson).not.toContain("%PDF");
    expect(JSON.parse(value.reportJson)).toEqual(value.report);
  });

  it("rejects invalid metadata and oversized inspected input", () => {
    expect(
      inspectFileType({
        fileName: "a",
        declaredMime: "",
        fileSize: 1,
        head: new Uint8Array(2),
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    expect(
      inspectFileType({
        fileName: "a",
        declaredMime: "",
        fileSize: 64 * 1024 + 1,
        head: new Uint8Array(64 * 1024 + 1),
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  });
});
