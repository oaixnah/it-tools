import { describe, expect, it, vi } from "vitest";

import { maximumEncodingSampleBytes } from "./text-encoding-types";
import { executeTextEncodingInspection } from "./text-encoding-execute";

describe("executeTextEncodingInspection", () => {
  it("reads only the first 256 KiB of a large virtual file", async () => {
    const sample = new Uint8Array(maximumEncodingSampleBytes);
    sample.fill(0x61);
    const slice = vi.fn(() => ({
      size: sample.length,
      arrayBuffer: async () => sample.buffer,
    }));
    const result = await executeTextEncodingInspection({
      name: "private-client-name.txt",
      type: "text/plain",
      size: 10 * 1024 * 1024 * 1024,
      slice,
    });

    expect(result.ok && result.value.report.sampleBytes).toBe(
      maximumEncodingSampleBytes,
    );
    expect(slice).toHaveBeenCalledWith(0, maximumEncodingSampleBytes);
    expect(result.ok && result.value.reportJson).not.toContain(
      "private-client-name",
    );
  });

  it("surfaces stable read failures", async () => {
    const result = await executeTextEncodingInspection({
      name: "private.txt",
      type: "text/plain",
      size: 8,
      slice: () => ({
        size: 8,
        arrayBuffer: async () => {
          throw new Error("private.txt");
        },
      }),
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "file" },
    });
  });
});
