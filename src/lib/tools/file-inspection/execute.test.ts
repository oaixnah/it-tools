import { describe, expect, it, vi } from "vitest";

import { executeFileTypeInspection } from "./execute";

describe("executeFileTypeInspection", () => {
  it("reads no more than 64 KiB and forwards only metadata", async () => {
    const head = new Uint8Array(64 * 1024);
    head.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const slice = vi.fn(() => ({
      size: head.byteLength,
      arrayBuffer: async () => head.buffer,
    }));
    const result = await executeFileTypeInspection({
      name: "private.png",
      type: "image/png",
      size: 10 * 1024 * 1024 * 1024,
      slice,
    });

    expect(result.ok && result.value.report.consistency).toBe("matched");
    expect(slice).toHaveBeenCalledWith(0, 64 * 1024);
    expect(result.ok && result.value.reportJson).not.toContain("private");
  });

  it("surfaces stable read failures", async () => {
    const result = await executeFileTypeInspection({
      name: "private.bin",
      type: "",
      size: 8,
      slice: () => ({
        size: 8,
        arrayBuffer: async () => {
          throw new Error("private.bin");
        },
      }),
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "file" },
    });
  });
});
