import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  downloadBlob,
  downloadBytes,
  downloadHref,
  downloadParts,
  downloadText,
} from "./download-shared";

const createObjectURL = vi.fn((_blob: Blob) => "blob:shared-download");
const revokeObjectURL = vi.fn();
let downloadName = "";

beforeEach(() => {
  vi.useFakeTimers();
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
  downloadName = "";
  vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
  vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
    (value) => {
      downloadName = value;
    },
  );
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("shared download helpers", () => {
  it("downloads text with the default plain text MIME type", () => {
    downloadText("hello", "hello.txt");
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("text/plain;charset=utf-8");
    expect(downloadName).toBe("hello.txt");
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:shared-download");
  });

  it("preserves an explicit MIME type and file name", () => {
    downloadText("{}", "data.json", "application/json;charset=utf-8");
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("application/json;charset=utf-8");
    expect(downloadName).toBe("data.json");
  });

  it("downloads blob parts through a typed Blob", () => {
    downloadParts(["a", "b"], "text/csv", "rows.csv");
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("text/csv");
    expect(blob.size).toBe(2);
    expect(downloadName).toBe("rows.csv");
  });

  it("downloads bytes as octet-stream and copies the input", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    downloadBytes(bytes, "payload.bin");
    bytes.fill(0);
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("application/octet-stream");
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([1, 2, 3]);
  });

  it("downloads a blob without changing its MIME type", () => {
    downloadBlob(new Blob(["png"], { type: "image/png" }), "image.png");
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("image/png");
    expect(downloadName).toBe("image.png");
  });

  it("downloads an existing href without creating or revoking an object URL", () => {
    downloadHref("data:image/png;base64,cG5n", "image.png");
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    expect(downloadName).toBe("image.png");
  });

  it("revokes the object URL after the anchor click", () => {
    const click = vi.mocked(HTMLAnchorElement.prototype.click);
    downloadText("hello", "hello.txt");
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(click.mock.invocationCallOrder[0]).toBeLessThan(
      revokeObjectURL.mock.invocationCallOrder[0]!,
    );
  });
});
