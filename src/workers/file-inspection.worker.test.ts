import { beforeEach, describe, expect, it, vi } from "vitest";

const hooks = vi.hoisted(() => ({
  createArchive: vi.fn(),
  extractArchive: vi.fn(),
  fileType: vi.fn(),
  textEncoding: vi.fn(),
  hexPage: vi.fn(),
  archive: vi.fn(),
}));

vi.mock("../lib/tools/archive-workflows/create", () => ({
  createArchive: hooks.createArchive,
}));

vi.mock("../lib/tools/archive-workflows/extract", () => ({
  executeArchiveExtraction: hooks.extractArchive,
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

vi.mock("../lib/tools/file-inspection/archive", () => ({
  executeArchiveInspection: hooks.archive,
}));

describe("file inspection worker routing", () => {
  beforeEach(async () => {
    vi.resetModules();
    hooks.createArchive.mockReset();
    hooks.extractArchive.mockReset();
    hooks.fileType.mockReset();
    hooks.textEncoding.mockReset();
    hooks.hexPage.mockReset();
    hooks.archive.mockReset();
    vi.stubGlobal("self", { onmessage: null, postMessage: vi.fn() });
    await import("./file-inspection.worker");
  });

  it("routes all file inspection tasks without reading on the main thread", async () => {
    const file = new File(["x"], "x.txt");
    const creation = {
      task: "archive-create" as const,
      format: "zip" as const,
      files: [{ path: "x.txt", file }],
    };
    hooks.createArchive.mockResolvedValueOnce({
      ok: true,
      value: { schemaVersion: 1, fileName: "archive.zip" },
    });
    await self.onmessage?.({
      data: { id: "create", input: creation },
    } as MessageEvent);
    expect(hooks.createArchive).toHaveBeenCalledWith(creation);
    expect(self.postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "create" }),
    );

    const extraction = {
      task: "archive-extract" as const,
      action: "list" as const,
      file,
    };
    hooks.extractArchive.mockResolvedValueOnce({
      ok: true,
      value: { schemaVersion: 1, kind: "listing", entries: [] },
    });
    await self.onmessage?.({
      data: { id: "extract", input: extraction },
    } as MessageEvent);
    expect(hooks.extractArchive).toHaveBeenCalledWith(extraction);
    expect(self.postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "extract" }),
    );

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

    hooks.archive.mockResolvedValueOnce({
      ok: true,
      value: { report: {}, reportJson: "{}" },
    });
    await self.onmessage?.({
      data: { id: "archive", input: { task: "archive", file } },
    } as MessageEvent);
    expect(hooks.archive).toHaveBeenCalledWith(file);
    expect(self.postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "archive" }),
    );
  });
});
