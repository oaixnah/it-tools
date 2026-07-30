import { beforeEach, describe, expect, it, vi } from "vitest";

const hooks = vi.hoisted(() => ({
  fileType: vi.fn(),
  textEncoding: vi.fn(),
  hexPage: vi.fn(),
}));

vi.mock("../lib/tools/file-inspection/execute", () => ({
  executeFileTypeInspection: hooks.fileType,
}));

vi.mock("../lib/tools/file-inspection/text-encoding-execute", () => ({
  executeTextEncodingInspection: hooks.textEncoding,
}));

vi.mock("../lib/tools/file-inspection/hex-execute", () => ({
  executeHexPage: hooks.hexPage,
}));

describe("file inspection worker routing", () => {
  beforeEach(async () => {
    vi.resetModules();
    hooks.fileType.mockReset();
    hooks.textEncoding.mockReset();
    hooks.hexPage.mockReset();
    vi.stubGlobal("self", { onmessage: null, postMessage: vi.fn() });
    await import("./file-inspection.worker");
  });

  it("routes all file inspection tasks without reading on the main thread", async () => {
    const file = new File(["x"], "x.txt");
    hooks.fileType.mockResolvedValueOnce({
      ok: true,
      value: { report: {}, reportJson: "{}" },
    });
    await self.onmessage?.({
      data: { id: "type", input: { task: "file-type", file } },
    } as MessageEvent);
    expect(hooks.fileType).toHaveBeenCalledWith(file);
    expect(self.postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "type" }),
    );

    hooks.textEncoding.mockResolvedValueOnce({
      ok: true,
      value: { report: {}, reportJson: "{}", preview: "x" },
    });
    await self.onmessage?.({
      data: { id: "encoding", input: { task: "text-encoding", file } },
    } as MessageEvent);
    expect(hooks.textEncoding).toHaveBeenCalledWith(file);
    expect(self.postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "encoding" }),
    );

    hooks.hexPage.mockResolvedValueOnce({
      ok: true,
      value: { page: {}, rows: [], pageText: "", diagnostics: [] },
    });
    await self.onmessage?.({
      data: {
        id: "hex",
        input: { task: "hex-page", file, offset: 17 },
      },
    } as MessageEvent);
    expect(hooks.hexPage).toHaveBeenCalledWith(file, 17);
    expect(self.postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "hex" }),
    );
  });
});
