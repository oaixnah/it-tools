import { describe, expect, it, vi } from "vitest";

import { maximumFileSliceBytes } from "./types";
import { readFileSlice } from "./source";

function source(bytes: Uint8Array, size = bytes.byteLength) {
  const slice = vi.fn((start = 0, end = size) => {
    const value = bytes.slice(start, Math.min(end, bytes.length));
    return {
      size: Math.min(end, size) - start,
      arrayBuffer: async () => value.buffer,
    };
  });
  return { name: "sample.bin", type: "", size, slice };
}

describe("readFileSlice", () => {
  it("reads only the requested range from a large source", async () => {
    const file = source(new Uint8Array(64 * 1024), 4 * 1024 * 1024 * 1024);
    const result = await readFileSlice(file, 0, 64 * 1024);

    expect(result.ok && result.value).toHaveLength(64 * 1024);
    expect(file.slice).toHaveBeenCalledWith(0, 64 * 1024);
  });

  it("rejects unsafe ranges and slices over 1 MiB", async () => {
    const file = source(new Uint8Array(8));
    await expect(readFileSlice(file, -1, 1)).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    await expect(
      readFileSlice(file, 0, maximumFileSliceBytes + 1),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "length" },
    });
    await expect(readFileSlice(file, 9, 0)).resolves.toMatchObject({
      ok: false,
      error: { path: "offset" },
    });
  });

  it("reports short and failed reads without leaking file details", async () => {
    const short = source(new Uint8Array(2), 4);
    await expect(readFileSlice(short, 0, 4)).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "file" },
    });
    const failed = {
      name: "secret.txt",
      type: "text/plain",
      size: 1,
      slice: () => ({
        size: 1,
        arrayBuffer: async () => {
          throw new Error("secret.txt");
        },
      }),
    };
    const result = await readFileSlice(failed, 0, 1);
    expect(result).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "The selected file could not be read.",
        path: "file",
      },
    });
  });
});
