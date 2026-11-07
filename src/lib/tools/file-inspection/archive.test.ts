import { describe, expect, it, vi } from "vitest";

import {
  maximumArchiveEntries,
  maximumArchiveMetadataBytes,
} from "./archive-types";
import { executeArchiveInspection } from "./archive";

const encoder = new TextEncoder();

function source(bytes: Uint8Array, name = "private-client.archive") {
  const slice = vi.fn((start = 0, end = bytes.length) => {
    const value = bytes.slice(start, end);
    return {
      size: value.byteLength,
      arrayBuffer: async () => value.buffer,
    };
  });
  return { name, type: "application/octet-stream", size: bytes.length, slice };
}

function concat(...parts: Uint8Array[]) {
  const output = new Uint8Array(
    parts.reduce((total, part) => total + part.length, 0),
  );
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function zipFixture({
  name = "docs/readme.txt",
  encrypted = false,
  content = encoder.encode("hello"),
}: {
  name?: string;
  encrypted?: boolean;
  content?: Uint8Array;
} = {}) {
  const nameBytes = encoder.encode(name);
  const local = new Uint8Array(30 + nameBytes.length + content.length);
  const localView = new DataView(local.buffer);
  local.set([0x50, 0x4b, 0x03, 0x04]);
  localView.setUint16(4, 20, true);
  localView.setUint16(6, encrypted ? 1 : 0, true);
  localView.setUint16(8, 0, true);
  localView.setUint16(10, 0, true);
  localView.setUint16(12, 0x5821, true);
  localView.setUint32(18, content.length, true);
  localView.setUint32(22, content.length, true);
  localView.setUint16(26, nameBytes.length, true);
  local.set(nameBytes, 30);
  local.set(content, 30 + nameBytes.length);

  const central = new Uint8Array(46 + nameBytes.length);
  const centralView = new DataView(central.buffer);
  central.set([0x50, 0x4b, 0x01, 0x02]);
  centralView.setUint16(4, 0x0314, true);
  centralView.setUint16(6, 20, true);
  centralView.setUint16(8, encrypted ? 1 : 0, true);
  centralView.setUint16(10, 0, true);
  centralView.setUint16(12, 0, true);
  centralView.setUint16(14, 0x5821, true);
  centralView.setUint32(20, content.length, true);
  centralView.setUint32(24, content.length, true);
  centralView.setUint16(28, nameBytes.length, true);
  central.set(nameBytes, 46);

  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  end.set([0x50, 0x4b, 0x05, 0x06]);
  endView.setUint16(8, 1, true);
  endView.setUint16(10, 1, true);
  endView.setUint32(12, central.length, true);
  endView.setUint32(16, local.length, true);
  return concat(local, central, end);
}

function writeTarText(header: Uint8Array, offset: number, value: string) {
  header.set(encoder.encode(value), offset);
}

function tarOctal(value: number, width: number) {
  return value.toString(8).padStart(width - 1, "0") + "\0";
}

function tarEntry(name: string, content: Uint8Array, type = "0") {
  const header = new Uint8Array(512);
  writeTarText(header, 0, name);
  writeTarText(header, 100, tarOctal(0o644, 8));
  writeTarText(header, 108, tarOctal(0, 8));
  writeTarText(header, 116, tarOctal(0, 8));
  writeTarText(header, 124, tarOctal(content.length, 12));
  writeTarText(header, 136, tarOctal(1_700_000_000, 12));
  header.fill(0x20, 148, 156);
  writeTarText(header, 156, type);
  writeTarText(header, 257, "ustar");
  writeTarText(header, 263, "00");
  const sum = header.reduce((total, byte) => total + byte, 0);
  writeTarText(header, 148, `${sum.toString(8).padStart(6, "0")}\0 `);
  const padded = new Uint8Array(Math.ceil(content.length / 512) * 512);
  padded.set(content);
  return concat(header, padded);
}

function tarFixture() {
  return concat(
    tarEntry("docs/", new Uint8Array(), "5"),
    tarEntry("docs/readme.txt", encoder.encode("hello")),
    new Uint8Array(1024),
  );
}

function gzipFixture() {
  const name = encoder.encode("notes.txt\0");
  const header = new Uint8Array(10 + name.length);
  header.set([0x1f, 0x8b, 8, 8]);
  new DataView(header.buffer).setUint32(4, 1_700_000_000, true);
  header[8] = 0;
  header[9] = 3;
  header.set(name, 10);
  const trailer = new Uint8Array(8);
  new DataView(trailer.buffer).setUint32(4, 12, true);
  return concat(header, Uint8Array.from([1, 2, 3]), trailer);
}

function zipEntryLimitFixture() {
  const localSignature = Uint8Array.from([0x50, 0x4b, 0x03, 0x04]);
  const central = new Uint8Array(maximumArchiveEntries * 46);
  for (let index = 0; index < maximumArchiveEntries; index += 1) {
    const offset = index * 46;
    central.set([0x50, 0x4b, 0x01, 0x02], offset);
    const view = new DataView(central.buffer, offset, 46);
    view.setUint16(4, 20, true);
    view.setUint16(6, 20, true);
  }
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  end.set([0x50, 0x4b, 0x05, 0x06]);
  endView.setUint16(8, maximumArchiveEntries + 1, true);
  endView.setUint16(10, maximumArchiveEntries + 1, true);
  endView.setUint32(12, central.length, true);
  endView.setUint32(16, localSignature.length, true);
  return concat(localSignature, central, end);
}

describe("executeArchiveInspection", () => {
  it("lists ZIP central-directory metadata and flags encryption", async () => {
    const file = source(zipFixture({ encrypted: true }));
    const result = await executeArchiveInspection(file);
    if (!result.ok) throw new Error(result.error.message);

    expect(result.value.report).toMatchObject({
      format: "zip",
      declaredEntryCount: 1,
      listedEntryCount: 1,
      encryptedEntryCount: 1,
      entries: [
        {
          path: "docs/readme.txt",
          kind: "file",
          compressedSize: 5,
          uncompressedSize: 5,
          method: "stored",
          encrypted: true,
        },
      ],
      diagnostics: [
        expect.objectContaining({ code: "ENCRYPTED_ENTRY", entryIndex: 0 }),
      ],
    });
    expect(result.value.reportJson).not.toContain("private-client");
    expect(JSON.parse(result.value.reportJson)).toEqual(result.value.report);
  });

  it("walks only TAR headers and lists file and directory entries", async () => {
    const file = source(tarFixture());
    const result = await executeArchiveInspection(file);
    if (!result.ok) throw new Error(result.error.message);

    expect(result.value.report).toMatchObject({
      format: "tar",
      declaredEntryCount: 2,
      listedEntryCount: 2,
      entries: [
        expect.objectContaining({ path: "docs/", kind: "directory" }),
        expect.objectContaining({
          path: "docs/readme.txt",
          kind: "file",
          uncompressedSize: 5,
        }),
      ],
      diagnostics: [],
    });
    expect(
      file.slice.mock.calls.every(
        ([start, end]) => (end ?? 0) - (start ?? 0) <= 1024 * 1024,
      ),
    ).toBe(true);
    expect(result.value.report.inspectedBytes).toBeLessThan(
      result.value.report.fileSize,
    );
  });

  it("reads Gzip header and trailer metadata without inflating content", async () => {
    const result = await executeArchiveInspection(source(gzipFixture()));
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.report).toMatchObject({
      format: "gzip",
      declaredEntryCount: 1,
      listedEntryCount: 1,
      entries: [
        {
          path: "notes.txt",
          kind: "file",
          compressedSize: 3,
          uncompressedSize: 12,
          modifiedAt: "2023-11-14T22:13:20.000Z",
          method: "deflate",
          encrypted: false,
        },
      ],
    });
  });

  it("returns stable empty, unsupported, truncated, and corrupt diagnostics", async () => {
    const empty = await executeArchiveInspection(source(new Uint8Array()));
    expect(empty).toMatchObject({
      ok: true,
      value: {
        report: {
          format: "unknown",
          diagnostics: [{ code: "EMPTY_FILE" }],
        },
      },
    });

    const unknown = await executeArchiveInspection(
      source(encoder.encode("plain text")),
    );
    expect(unknown).toMatchObject({
      ok: true,
      value: {
        report: { diagnostics: [{ code: "UNSUPPORTED_FORMAT" }] },
      },
    });

    const truncatedZip = zipFixture().slice(0, -10);
    const truncated = await executeArchiveInspection(source(truncatedZip));
    expect(truncated).toMatchObject({
      ok: true,
      value: {
        report: {
          format: "zip",
          diagnostics: [
            { code: "TRUNCATED_ARCHIVE" },
            { code: "CORRUPT_STRUCTURE" },
          ],
        },
      },
    });

    const tar = tarFixture();
    tar[148] ^= 1;
    const corrupt = await executeArchiveInspection(source(tar));
    expect(corrupt).toMatchObject({
      ok: true,
      value: {
        report: {
          format: "tar",
          diagnostics: [{ code: "CORRUPT_STRUCTURE" }],
        },
      },
    });
  });

  it("enforces safe metadata and entry ceilings", () => {
    expect(maximumArchiveEntries).toBe(10_000);
    expect(maximumArchiveMetadataBytes).toBe(8 * 1024 * 1024);
  });

  it("limits large archives to 10,000 listed entries", async () => {
    const result = await executeArchiveInspection(
      source(zipEntryLimitFixture()),
    );
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.report).toMatchObject({
      format: "zip",
      declaredEntryCount: maximumArchiveEntries + 1,
      listedEntryCount: maximumArchiveEntries,
      entriesTruncated: true,
      diagnostics: [expect.objectContaining({ code: "RESOURCE_LIMIT" })],
    });
    expect(result.value.report.inspectedBytes).toBeLessThanOrEqual(
      maximumArchiveMetadataBytes,
    );
  });

  it("rejects unsafe file sizes before reading", async () => {
    const file = source(new Uint8Array([1]));
    const result = await executeArchiveInspection({
      ...file,
      size: Number.MAX_SAFE_INTEGER + 1,
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "file" },
    });
    expect(file.slice).not.toHaveBeenCalled();
  });
});
