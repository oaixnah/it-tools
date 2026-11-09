import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { copyLabels, copyText } from "./clipboard";

const mocks = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  writeText: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

beforeEach(() => {
  mocks.toastSuccess.mockClear();
  mocks.toastError.mockClear();
  mocks.writeText.mockReset();
  vi.stubGlobal("navigator", { clipboard: { writeText: mocks.writeText } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("copyText", () => {
  it("copies text and reports success in English", async () => {
    mocks.writeText.mockResolvedValue(undefined);

    await expect(copyText("hello", "en")).resolves.toBe(true);

    expect(mocks.writeText).toHaveBeenCalledWith("hello");
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Copied to clipboard");
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("reports success in Chinese", async () => {
    mocks.writeText.mockResolvedValue(undefined);

    await expect(copyText("你好", "zh")).resolves.toBe(true);

    expect(mocks.toastSuccess).toHaveBeenCalledWith("已复制到剪贴板");
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("reports failure without throwing", async () => {
    mocks.writeText.mockRejectedValue(new Error("blocked"));

    await expect(copyText("secret", "en")).resolves.toBe(false);

    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Could not copy. Please copy manually.",
    );
  });

  it("reports failure in Chinese when the clipboard API is unavailable", async () => {
    vi.stubGlobal("navigator", {});

    await expect(copyText("secret", "zh")).resolves.toBe(false);

    expect(mocks.toastError).toHaveBeenCalledWith("复制失败，请手动复制");
  });

  it("keeps the shared locale labels in one place", () => {
    expect(copyLabels.en.copied).toBe("Copied to clipboard");
    expect(copyLabels.zh.copied).toBe("已复制到剪贴板");
    expect(copyLabels.en.copyFailed).toBe(
      "Could not copy. Please copy manually.",
    );
    expect(copyLabels.zh.copyFailed).toBe("复制失败，请手动复制");
  });
});
