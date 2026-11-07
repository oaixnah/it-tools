import { gunzipSync, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { executeArchiveInspection } from "../file-inspection/archive";
import { createArchive } from "./create";
import {
  maximumArchiveCreationFileBytes,
  maximumArchiveCreationFiles,
  maximumArchiveCreationInputBytes,
  maximumArchiveCreationOutputBytes,
  maximumArchivePathBytes,
  type ArchiveCreationRequest,
} from "./types";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function file(value: string | Uint8Array, reportedSize?: number) {
  const bytes = typeof value === "string" ? encoder.encode(value) : value;
  return {
    name: "private-source.bin",
    size: reportedSize ?? bytes.byteLength,
    type: "application/octet-stream",
    async arrayBuffer() {
      return bytes.slice().buffer;
    },
  } as File;
}

function request(
  format: ArchiveCreationRequest["format"],
): ArchiveCreationRequest {
  return {
    task: "archive-create",
    format,
    files: [
      { path: "notes/readme.txt", file: file("hello") },
      { path: "empty.bin", file: file("") },
    ],
  };
}

async function bytes(blob: Blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

describe("createArchive", () => {
  it("creates deterministic sorted ZIP output without source metadata", async () => {
    const first = await createArchive(request("zip"));
    const reversedRequest = request("zip");
    reversedRequest.files.reverse();
    const second = await createArchive(reversedRequest);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.value).toMatchObject({
      schemaVersion: 1,
      fileName: "archive.zip",
      mimeType: "application/zip",
      entryCount: 2,
      inputBytes: 5,
    });
    expect(first.value.entries.map((entry) => entry.path)).toEqual([
      "empty.bin",
      "notes/readme.txt",
    ]);
    expect(await bytes(first.value.blob)).toEqual(
      await bytes(second.value.blob),
    );
    const extracted = unzipSync(await bytes(first.value.blob));
    expect(Object.keys(extracted)).toEqual(["empty.bin", "notes/readme.txt"]);
    expect(decoder.decode(extracted["notes/readme.txt"])).toBe("hello");
  });

  it.each([
    ["tar", "archive.tar", false],
    ["tar-gzip", "archive.tar.gz", true],
  ] as const)(
    "creates inspectable deterministic %s output",
    async (format, name, gzip) => {
      const result = await createArchive(request(format));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.fileName).toBe(name);
      const raw = await bytes(result.value.blob);
      const tar = gzip ? gunzipSync(raw) : raw;
      expect(decoder.decode(tar.slice(0, 9)).replaceAll("\0", "")).toBe(
        "empty.bin",
      );
      expect(decoder.decode(tar.slice(100, 107))).toBe("0000644");
      expect(decoder.decode(tar.slice(108, 115))).toBe("0000000");
      const inspected = await executeArchiveInspection({
        name,
        size: tar.byteLength,
        type: "application/x-tar",
        slice(start = 0, end = tar.byteLength) {
          const part = tar.slice(start, end);
          return {
            size: part.byteLength,
            async arrayBuffer() {
              return part.buffer;
            },
          };
        },
      });
      expect(inspected.ok).toBe(true);
      if (inspected.ok)
        expect(
          inspected.value.report.entries.map((entry) => entry.path),
        ).toEqual(["empty.bin", "notes/readme.txt"]);
    },
  );

  it.each([
    ["/absolute.txt", "files.0.path"],
    ["../escape.txt", "files.0.path"],
    ["safe/../escape.txt", "files.0.path"],
    ["safe\\name.txt", "files.0.path"],
    ["safe//name.txt", "files.0.path"],
    ["control\u0000.txt", "files.0.path"],
  ])("rejects unsafe archive path %j", async (path, expectedPath) => {
    const value = request("zip");
    value.files = [{ path, file: file("x") }];
    const result = await createArchive(value);
    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "INVALID_INPUT",
        path: expectedPath,
      }),
    });
  });

  it("rejects duplicate and oversized paths", async () => {
    const duplicate = request("zip");
    duplicate.files = [
      { path: "same", file: file("a") },
      { path: "same", file: file("b") },
    ];
    expect(await createArchive(duplicate)).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "files.1.path" }),
    });
    const long = request("zip");
    long.files = [
      { path: "x".repeat(maximumArchivePathBytes + 1), file: file("x") },
    ];
    expect(await createArchive(long)).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "LIMIT_EXCEEDED",
        path: "files.0.path",
      }),
    });
  });

  it("rejects empty, excessive, changed, and unreadable inputs", async () => {
    expect(
      await createArchive({ task: "archive-create", format: "zip", files: [] }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "EMPTY_INPUT", path: "files" }),
    });
    const excessive = request("zip");
    excessive.files = Array.from(
      { length: maximumArchiveCreationFiles + 1 },
      (_, index) => ({ path: `${index}`, file: file("") }),
    );
    expect((await createArchive(excessive)).ok).toBe(false);
    const changed = request("zip");
    changed.files = [{ path: "changed", file: file("x", 2) }];
    expect(await createArchive(changed)).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "files.0.file" }),
    });
    const unreadable = request("zip");
    unreadable.files = [{ path: "bad", file: {} as File }];
    expect((await createArchive(unreadable)).ok).toBe(false);
  });

  it("locks creation resource ceilings and rejects size overflow before reading", async () => {
    expect(maximumArchiveCreationFileBytes).toBe(25 * 1024 * 1024);
    expect(maximumArchiveCreationInputBytes).toBe(100 * 1024 * 1024);
    expect(maximumArchiveCreationOutputBytes).toBe(100 * 1024 * 1024);
    let reads = 0;
    const oversized = {
      size: maximumArchiveCreationFileBytes + 1,
      async arrayBuffer() {
        reads += 1;
        return new ArrayBuffer(0);
      },
    } as File;
    const value = request("zip");
    value.files = [{ path: "huge", file: oversized }];
    expect((await createArchive(value)).ok).toBe(false);
    expect(reads).toBe(0);
  });

  it("rejects unsupported formats and USTAR-incompatible paths", async () => {
    expect(
      await createArchive({ ...request("zip"), format: "rar" as never }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "format" }),
    });
    const value = request("tar");
    value.files = [{ path: "x".repeat(101), file: file("x") }];
    expect(await createArchive(value)).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "files.0.path" }),
    });
  });
});
