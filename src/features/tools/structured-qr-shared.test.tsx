import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  downloadQrPng,
  downloadQrSvg,
  isStructuredQrAppearance,
  useQrSvgPreviewUrl,
} from "./structured-qr-shared";

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("structured QR workbench helpers", () => {
  it("accepts only bounded, contrasting QR appearance presets", () => {
    const valid = {
      errorCorrectionLevel: "M",
      margin: 4,
      foreground: "#000000",
      background: "#FFFFFF",
    };
    expect(isStructuredQrAppearance(valid)).toBe(true);
    expect(isStructuredQrAppearance({ ...valid, margin: 17 })).toBe(false);
    expect(isStructuredQrAppearance({ ...valid, foreground: "black" })).toBe(
      false,
    );
    expect(isStructuredQrAppearance({ ...valid, background: "#000000" })).toBe(
      false,
    );
  });

  it("creates, replaces, and revokes SVG preview object URLs", () => {
    const create = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:first")
      .mockReturnValueOnce("blob:second");
    const revoke = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => undefined);
    const { result, rerender, unmount } = renderHook(
      ({ svg }: { svg: string | null }) => useQrSvgPreviewUrl(svg),
      { initialProps: { svg: "<svg>first</svg>" } },
    );
    expect(result.current).toBe("blob:first");
    act(() => rerender({ svg: "<svg>second</svg>" }));
    expect(result.current).toBe("blob:second");
    expect(revoke).toHaveBeenCalledWith("blob:first");
    unmount();
    expect(revoke).toHaveBeenCalledWith("blob:second");
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("downloads SVG and PNG with caller-provided fixed names", () => {
    const downloads: Array<{ href: string; name: string }> = [];
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:svg");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    downloadQrSvg("<svg/>", "fixed.svg");
    downloadQrPng("data:image/png;base64,cG5n", "fixed.png");
    expect(downloads).toEqual([
      { href: "blob:svg", name: "fixed.svg" },
      { href: "data:image/png;base64,cG5n", name: "fixed.png" },
    ]);
  });
});
