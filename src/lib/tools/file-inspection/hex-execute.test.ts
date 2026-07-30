import { describe, expect, it, vi } from "vitest";

import { hexPageBytes } from "./hex-types";
import { executeHexPage } from "./hex-execute";

describe("executeHexPage", () => {
  it("reads only 256 bytes at the requested offset from a large file", async () => {
    const bytes = new Uint8Array(hexPageBytes);
    bytes.fill(0x41);
    const slice = vi.fn(() => ({
      size: bytes.length,
      arrayBuffer: async () => bytes.buffer,
    }));
    const result = await executeHexPage(
      {
        name: "private-client.bin",
        type: "application/octet-stream",
        size: 10 * 1024 * 1024 * 1024,
        slice,
      },
      0x123,
    );

    expect(result.ok && result.value.page.offset).toBe(0x123);
    expect(result.ok && result.value.rows[0]?.ascii).toBe("AAAAAAAAAAAAAAAA");
    expect(slice).toHaveBeenCalledWith(0x123, 0x123 + hexPageBytes);
    expect(result.ok && result.value.pageText).not.toContain("private-client");
    expect(result.ok && "bytes" in result.value).toBe(false);
  });

  it("reads only the remaining bytes at EOF", async () => {
    const bytes = Uint8Array.from([0x41, 0x42, 0x43]);
    const slice = vi.fn(() => ({
      size: bytes.length,
      arrayBuffer: async () => bytes.buffer,
    }));
    const result = await executeHexPage(
      { name: "x", type: "", size: 1_000, slice },
      997,
    );
    expect(result.ok && result.value.page.readBytes).toBe(3);
    expect(slice).toHaveBeenCalledWith(997, 1_000);
  });

  it("surfaces invalid offsets and stable read failures", async () => {
    const slice = vi.fn();
    await expect(
      executeHexPage({ name: "x", type: "", size: 10, slice }, 10),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "offset" },
    });
    expect(slice).not.toHaveBeenCalled();

    const failed = await executeHexPage(
      {
        name: "private.bin",
        type: "",
        size: 8,
        slice: () => ({
          size: 8,
          arrayBuffer: async () => {
            throw new Error("private.bin");
          },
        }),
      },
      0,
    );
    expect(failed).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "file" },
    });
  });
});
