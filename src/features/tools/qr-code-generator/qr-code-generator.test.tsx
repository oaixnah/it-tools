import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { chooseSelectOption } from "@/test/select";
import { QrCodeGenerator } from "./qr-code-generator";

const hooks = vi.hoisted(() => ({
  output: "",
  create: vi.fn(() => ({ version: 3, modules: { size: 29 } })),
  toString: vi.fn(async () => '<svg viewBox="0 0 29 29"><path/></svg>'),
  toDataURL: vi.fn(async () => "data:image/png;base64,cXI="),
  toastSuccess: vi.fn(),
}));

vi.mock("qrcode", () => ({
  default: {
    create: hooks.create,
    toString: hooks.toString,
    toDataURL: hooks.toDataURL,
  },
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess },
}));

vi.mock(
  "@/components/layout/tool-workspace-provider",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/components/layout/tool-workspace-provider")
      >();
    return {
      ...actual,
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
    };
  },
);

beforeEach(() => {
  hooks.output = "";
  hooks.create.mockReset();
  hooks.create.mockReturnValue({ version: 3, modules: { size: 29 } });
  hooks.toString.mockClear();
  hooks.toDataURL.mockClear();
  hooks.toastSuccess.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:qr-preview")
    .mockReturnValue("blob:qr-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("QrCodeGenerator", () => {
  it("generates a preview and publishes SVG workspace output", async () => {
    const user = userEvent.setup();
    render(<QrCodeGenerator locale="en" />);

    await user.type(screen.getByLabelText("UTF-8 text"), "Hello 世界");
    await chooseSelectOption(user, "Error correction level", "H");
    fireEvent.change(screen.getByLabelText("Margin (modules)"), {
      target: { value: "8" },
    });
    fireEvent.change(screen.getByLabelText("Foreground color"), {
      target: { value: "#123456" },
    });
    fireEvent.change(screen.getByLabelText("Background color"), {
      target: { value: "#abcdef" },
    });
    await user.click(screen.getByRole("button", { name: "Generate QR code" }));

    await expect(
      screen.findByAltText("Generated QR code preview"),
    ).resolves.toHaveAttribute("src", "blob:qr-preview");
    expect(screen.getByText(/12 UTF-8 bytes/u)).toBeVisible();
    expect(hooks.output).toContain("<svg");
    expect(hooks.toString).toHaveBeenCalledWith(
      "Hello 世界",
      expect.objectContaining({
        type: "svg",
        errorCorrectionLevel: "H",
        margin: 8,
        scale: 8,
        color: { dark: "#123456", light: "#abcdef" },
      }),
    );
    expect(hooks.toDataURL).toHaveBeenCalledWith(
      "Hello 世界",
      expect.objectContaining({ type: "image/png", scale: 8 }),
    );
  });

  it("clears stale output and revokes the preview after input changes", async () => {
    const user = userEvent.setup();
    render(<QrCodeGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate QR code" }));
    await screen.findByAltText("Generated QR code preview");

    await user.type(screen.getByLabelText("UTF-8 text"), "changed");

    await waitFor(() =>
      expect(
        screen.queryByAltText("Generated QR code preview"),
      ).not.toBeInTheDocument(),
    );
    expect(hooks.output).toBe("");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:qr-preview");
  });

  it("downloads exact SVG and PNG outputs", async () => {
    const user = userEvent.setup();
    const downloads: Array<{ href: string; name: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    render(<QrCodeGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate QR code" }));
    await screen.findByAltText("Generated QR code preview");

    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));

    expect(downloads).toEqual([
      { href: "blob:qr-download", name: "qr-code.svg" },
      { href: "data:image/png;base64,cXI=", name: "qr-code.png" },
    ]);
    expect(hooks.toastSuccess).toHaveBeenCalledTimes(2);
  });

  it("localizes capacity failures without exposing renderer details", async () => {
    const user = userEvent.setup();
    hooks.create.mockImplementation(() => {
      throw new Error("too big");
    });
    const { rerender } = render(<QrCodeGenerator locale="en" />);
    await user.type(screen.getByLabelText("UTF-8 text"), "oversized");
    await user.click(screen.getByRole("button", { name: "Generate QR code" }));
    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "exceeds QR version 40 capacity",
    );

    rerender(<QrCodeGenerator locale="zh" />);
    await user.click(screen.getByRole("button", { name: "生成二维码" }));
    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "超过所选纠错级别",
    );
  });
});
