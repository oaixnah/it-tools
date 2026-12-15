import { gzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { createArchive } from "./create";
import { executeArchiveExtraction } from "./extract";
import {
  maximumArchiveExpandedBytes,
  maximumArchiveExtractionEntries,
  maximumArchiveExtractionInputBytes,
  maximumArchiveExtractionOutputBytes,
} from "./types";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function source(bytes: Uint8Array, reportedSize = bytes.byteLength) {
  return {
    name: "private-archive.bin",
    size: reportedSize,
    type: "application/octet-stream",
    async arrayBuffer() {
      return bytes.slice().buffer;
    },
  } as File;
}

async function blobBytes(blob: Blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

function findSignature(bytes: Uint8Array, signature: number, start = 0) {
  for (let offset = start; offset + 4 <= bytes.length; offset += 1) {
    const value =
      (bytes[offset] |
        (bytes[offset + 1] << 8) |
        (bytes[offset + 2] << 16) |
        (bytes[offset + 3] << 24)) >>>
      0;
    if (value === signature) return offset;
  }
  return -1;
}

function setU16(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = value;
  bytes[offset + 1] = value >>> 8;
}

function setU32(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = value;
  bytes[offset + 1] = value >>> 8;
  bytes[offset + 2] = value >>> 16;
  bytes[offset + 3] = value >>> 24;
}

async function list(bytes: Uint8Array) {
  return executeArchiveExtraction({
    task: "archive-extract",
    action: "list",
    file: source(bytes),
  });
}

async function extract(bytes: Uint8Array, entryIndex = 0) {
  return executeArchiveExtraction({
    task: "archive-extract",
    action: "extract",
    file: source(bytes),
    entryIndex,
  });
}

describe("executeArchiveExtraction", () => {
  it("lists and extracts CRC-validated ZIP regular files by stable index", async () => {
    const zip = zipSync(
      {
        "docs/readme.txt": encoder.encode("hello"),
        "empty.bin": new Uint8Array(),
      },
      { level: 6 },
    );
    const listed = await list(zip);
    expect(listed).toEqual({
      ok: true,
      value: {
        schemaVersion: 1,
        kind: "listing",
        format: "zip",
        archiveBytes: zip.byteLength,
        entryCount: 2,
        entries: [
          { index: 0, path: "docs/readme.txt", bytes: 5 },
          { index: 1, path: "empty.bin", bytes: 0 },
        ],
      },
    });
    const extracted = await extract(zip, 0);
    expect(extracted.ok).toBe(true);
    if (!extracted.ok || extracted.value.kind !== "extracted") return;
    expect(extracted.value).toMatchObject({
      format: "zip",
      sourcePath: "docs/readme.txt",
      fileName: "extracted-entry.bin",
      outputBytes: 5,
    });
    expect(decoder.decode(await blobBytes(extracted.value.blob))).toBe("hello");
  });

  it.each([
    ["tar", false],
    ["tar-gzip", true],
  ] as const)(
    "lists and extracts Creator-compatible %s",
    async (format, compressed) => {
      const created = await createArchive({
        task: "archive-create",
        format,
        files: [
          { path: "docs/item.txt", file: source(encoder.encode("tar value")) },
        ],
      });
      expect(created.ok).toBe(true);
      if (!created.ok) return;
      const archive = await blobBytes(created.value.blob);
      const listed = await list(archive);
      expect(listed.ok).toBe(true);
      if (!listed.ok || listed.value.kind !== "listing") return;
      expect(listed.value.format).toBe(compressed ? "tar-gzip" : "tar");
      expect(listed.value.entries).toEqual([
        { index: 0, path: "docs/item.txt", bytes: 9 },
      ]);
      const extracted = await extract(archive);
      expect(extracted.ok).toBe(true);
      if (!extracted.ok || extracted.value.kind !== "extracted") return;
      expect(decoder.decode(await blobBytes(extracted.value.blob))).toBe(
        "tar value",
      );
    },
  );

  it("lists and extracts a raw Gzip payload without trusting its source name", async () => {
    const gzip = gzipSync(encoder.encode("private gzip payload"), {
      filename: "private-name.txt",
      mtime: 0,
    });
    const listed = await list(gzip);
    expect(listed).toEqual({
      ok: true,
      value: {
        schemaVersion: 1,
        kind: "listing",
        format: "gzip",
        archiveBytes: gzip.byteLength,
        entryCount: 1,
        entries: [{ index: 0, path: null, bytes: 20 }],
      },
    });
    const extracted = await extract(gzip);
    expect(extracted.ok).toBe(true);
    if (!extracted.ok || extracted.value.kind !== "extracted") return;
    expect(extracted.value.sourcePath).toBeNull();
    expect(extracted.value.fileName).toBe("extracted-entry.bin");
    expect(decoder.decode(await blobBytes(extracted.value.blob))).toBe(
      "private gzip payload",
    );
  });

  it("concatenates multi-member Gzip payloads and validates the last member", async () => {
    const first = gzipSync(encoder.encode("first "), { mtime: 0 });
    const second = gzipSync(encoder.encode("second"), { mtime: 0 });
    const multi = new Uint8Array(first.byteLength + second.byteLength);
    multi.set(first);
    multi.set(second, first.byteLength);

    const listed = await list(multi);
    expect(listed).toEqual({
      ok: true,
      value: {
        schemaVersion: 1,
        kind: "listing",
        format: "gzip",
        archiveBytes: multi.byteLength,
        entryCount: 1,
        entries: [{ index: 0, path: null, bytes: 12 }],
      },
    });
    const extracted = await extract(multi);
    expect(extracted.ok).toBe(true);
    if (!extracted.ok || extracted.value.kind !== "extracted") return;
    expect(decoder.decode(await blobBytes(extracted.value.blob))).toBe(
      "first second",
    );

    const corrupt = multi.slice();
    corrupt[corrupt.length - 8] ^= 1;
    expect(await list(corrupt)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "INVALID_INPUT" }),
    });
  });

  it.each(["../escape.txt", "/absolute.txt", "safe\\name.txt"])(
    "rejects unsafe ZIP path %j",
    async (path) => {
      const result = await list(zipSync({ [path]: encoder.encode("x") }));
      expect(result).toEqual({
        ok: false,
        error: expect.objectContaining({
          code: "INVALID_INPUT",
          path: "entries",
        }),
      });
    },
  );

  it("rejects duplicate normalized ZIP paths", async () => {
    const zip = zipSync(
      { "a.txt": encoder.encode("a"), "b.txt": encoder.encode("b") },
      { level: 0 },
    );
    const firstCentral = findSignature(zip, 0x02014b50);
    const secondCentral = findSignature(zip, 0x02014b50, firstCentral + 4);
    const secondLocal = findSignature(zip, 0x04034b50, 1);
    expect(secondCentral).toBeGreaterThan(0);
    expect(secondLocal).toBeGreaterThan(0);
    zip[secondCentral + 46] = 0x61;
    zip[secondLocal + 30] = 0x61;
    const result = await list(zip);
    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "entries" }),
    });
  });

  it("rejects encrypted, ZIP64, and oversized ZIP declarations before inflate", async () => {
    const encrypted = zipSync({ "a.txt": encoder.encode("value") });
    const local = findSignature(encrypted, 0x04034b50);
    const central = findSignature(encrypted, 0x02014b50);
    setU16(encrypted, local + 6, 1);
    setU16(encrypted, central + 8, 1);
    expect(await list(encrypted)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "UNSUPPORTED_VALUE" }),
    });

    const zip64 = zipSync({ "a.txt": encoder.encode("value") });
    setU32(zip64, findSignature(zip64, 0x02014b50) + 24, 0xffffffff);
    expect(await list(zip64)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "UNSUPPORTED_VALUE" }),
    });

    const oversized = zipSync({ "a.txt": encoder.encode("value") });
    setU32(
      oversized,
      findSignature(oversized, 0x02014b50) + 24,
      maximumArchiveExtractionOutputBytes + 1,
    );
    expect(await list(oversized)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "LIMIT_EXCEEDED" }),
    });
  });

  it("rejects CRC corruption and invalid selection", async () => {
    const zip = zipSync({ "a.txt": encoder.encode("stored") }, { level: 0 });
    const local = findSignature(zip, 0x04034b50);
    const nameBytes = zip[local + 26] | (zip[local + 27] << 8);
    const extraBytes = zip[local + 28] | (zip[local + 29] << 8);
    zip[local + 30 + nameBytes + extraBytes] ^= 0xff;
    expect(await extract(zip)).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "entryIndex" }),
    });
    expect(
      await extract(zipSync({ "a.txt": encoder.encode("x") }), 99),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "entryIndex" }),
    });
  });

  it("rejects linked TAR entries and invalid header checksums", async () => {
    const created = await createArchive({
      task: "archive-create",
      format: "tar",
      files: [{ path: "item", file: source(encoder.encode("x")) }],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const linked = await blobBytes(created.value.blob);
    linked[156] = 0x32;
    linked.fill(0x20, 148, 156);
    let sum = 0;
    for (let index = 0; index < 512; index += 1) sum += linked[index];
    const checksum = sum.toString(8).padStart(6, "0");
    linked.set(encoder.encode(checksum), 148);
    linked[154] = 0;
    linked[155] = 0x20;
    expect(await list(linked)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "UNSUPPORTED_VALUE" }),
    });

    const corrupt = await blobBytes(created.value.blob);
    corrupt[0] ^= 1;
    expect(await list(corrupt)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "INVALID_INPUT" }),
    });
  });

  it("rejects malformed Gzip, empty, unsupported, changed, and oversized files", async () => {
    const gzip = gzipSync(encoder.encode("value"));
    gzip[gzip.length - 8] ^= 1;
    expect(await list(gzip)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "INVALID_INPUT" }),
    });
    expect(await list(new Uint8Array())).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "EMPTY_INPUT" }),
    });
    expect(await list(encoder.encode("not an archive"))).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "UNSUPPORTED_VALUE" }),
    });
    const changed = await executeArchiveExtraction({
      task: "archive-extract",
      action: "list",
      file: source(gzip, gzip.byteLength + 1),
    });
    expect(changed).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "file" }),
    });
    let reads = 0;
    const oversized = {
      size: maximumArchiveExtractionInputBytes + 1,
      async arrayBuffer() {
        reads += 1;
        return new ArrayBuffer(0);
      },
    } as File;
    const result = await executeArchiveExtraction({
      task: "archive-extract",
      action: "list",
      file: oversized,
    });
    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "LIMIT_EXCEEDED" }),
    });
    expect(reads).toBe(0);
  });

  it("locks extraction resource ceilings", () => {
    expect(maximumArchiveExtractionInputBytes).toBe(100 * 1024 * 1024);
    expect(maximumArchiveExtractionOutputBytes).toBe(50 * 1024 * 1024);
    expect(maximumArchiveExpandedBytes).toBe(100 * 1024 * 1024);
    expect(maximumArchiveExtractionEntries).toBe(10_000);
  });
});
