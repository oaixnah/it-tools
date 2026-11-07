import { describe, expect, it, vi } from "vitest";

import { maximumConfigInputBytes, readStrictUtf8ConfigFile } from "./file";

function encodedFile(value: string) {
  const bytes = new TextEncoder().encode(value);
  return {
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer as ArrayBuffer,
  };
}

describe("readStrictUtf8ConfigFile", () => {
  it("decodes valid UTF-8 text", async () => {
    await expect(
      readStrictUtf8ConfigFile(encodedFile("配置=value")),
    ).resolves.toEqual({
      ok: true,
      text: "配置=value",
    });
  });

  it("rejects oversized files before reading their bytes", async () => {
    const arrayBuffer = vi.fn<() => Promise<ArrayBuffer>>();

    await expect(
      readStrictUtf8ConfigFile({
        size: maximumConfigInputBytes + 1,
        arrayBuffer,
      }),
    ).resolves.toEqual({ ok: false, error: "FILE_TOO_LARGE" });
    expect(arrayBuffer).not.toHaveBeenCalled();
  });

  it("distinguishes invalid UTF-8 from file read failures", async () => {
    const invalid = new Uint8Array([0xff]);

    await expect(
      readStrictUtf8ConfigFile({
        size: invalid.byteLength,
        arrayBuffer: async () => invalid.buffer,
      }),
    ).resolves.toEqual({ ok: false, error: "INVALID_UTF8" });

    await expect(
      readStrictUtf8ConfigFile({
        size: 1,
        arrayBuffer: async () => {
          throw new Error("read failed");
        },
      }),
    ).resolves.toEqual({ ok: false, error: "READ_FAILED" });
  });
});
