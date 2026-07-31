import { describe, expect, it, vi } from "vitest";

import { executeSvgPng } from "./svg-png";

const bitmap = {
  width: 2,
  height: 2,
  close: vi.fn(),
} as unknown as ImageBitmap;

describe("executeSvgPng", () => {
  it("returns a fixed PNG artifact", async () => {
    const render = vi.fn(async () => new Blob(["png"], { type: "image/png" }));
    const result = await executeSvgPng(bitmap, 320, 240, { render });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(render).toHaveBeenCalledWith(bitmap, 320, 240);
    expect(result.value).toMatchObject({
      outputWidth: 320,
      outputHeight: 240,
      outputBytes: 3,
      fileName: "converted-svg.png",
    });
  });

  it("rejects unsafe requests and non-PNG output", async () => {
    const render = vi.fn(async () => new Blob(["x"], { type: "image/jpeg" }));
    const close = vi.fn();
    const unsafeBitmap = {
      width: 2,
      height: 2,
      close,
    } as unknown as ImageBitmap;
    expect((await executeSvgPng(null as never, 1, 1, { render })).ok).toBe(
      false,
    );
    expect((await executeSvgPng(unsafeBitmap, 0, 1, { render })).ok).toBe(
      false,
    );
    expect(close).toHaveBeenCalledOnce();
    expect((await executeSvgPng(bitmap, 1, 1, { render })).ok).toBe(false);
  });

  it("maps rendering failures to a safe field error", async () => {
    const result = await executeSvgPng(bitmap, 1, 1, {
      render: async () => {
        throw new Error("private decoder detail");
      },
    });
    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "INVALID_INPUT", path: "bitmap" }),
    });
  });
});
