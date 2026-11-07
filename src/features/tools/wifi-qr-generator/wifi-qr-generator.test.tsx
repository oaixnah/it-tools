import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { chooseSelectOption } from "@/test/select";
import { WifiQrGenerator } from "./wifi-qr-generator";

const hooks = vi.hoisted(() => ({
  output: "",
  create: vi.fn(() => ({ version: 4, modules: { size: 33 } })),
  toString: vi.fn(async () => '<svg viewBox="0 0 33 33"><path/></svg>'),
  toDataURL: vi.fn(async () => "data:image/png;base64,d2lmaQ=="),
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
  hooks.create.mockReturnValue({ version: 4, modules: { size: 33 } });
  hooks.toString.mockClear();
  hooks.toDataURL.mockClear();
  hooks.toastSuccess.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:wifi-preview")
    .mockReturnValue("blob:wifi-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("WifiQrGenerator", () => {
  it("generates a hidden WPA preview and publishes the payload", async () => {
    const user = userEvent.setup();
    render(<WifiQrGenerator locale="en" />);

    await user.type(screen.getByLabelText("Network name (SSID)"), "Cafe;WiFi");
    await user.type(screen.getByLabelText("Wi-Fi password"), 's"ecret');
    await user.click(screen.getByRole("checkbox", { name: "Hidden network" }));
    await chooseSelectOption(user, "Error correction level", "H");
    fireEvent.change(screen.getByLabelText("Margin (modules)"), {
      target: { value: "8" },
    });
    await user.click(
      screen.getByRole("button", { name: "Generate Wi-Fi QR code" }),
    );

    await expect(
      screen.findByAltText("Generated Wi-Fi QR code preview"),
    ).resolves.toHaveAttribute("src", "blob:wifi-preview");
    expect(hooks.output).toBe('WIFI:T:WPA;S:Cafe\\;WiFi;P:s\\"ecret;H:true;;');
    expect(hooks.toString).toHaveBeenCalledWith(
      hooks.output,
      expect.objectContaining({
        type: "svg",
        errorCorrectionLevel: "H",
        margin: 8,
        scale: 8,
      }),
    );
  });

  it("clears the password for open networks and invalidates stale output", async () => {
    const user = userEvent.setup();
    render(<WifiQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate Wi-Fi QR code" }),
    );
    await screen.findByAltText("Generated Wi-Fi QR code preview");

    await chooseSelectOption(
      user,
      "Network type",
      "Open network (no password)",
    );

    expect(screen.getByLabelText("Wi-Fi password")).toBeDisabled();
    expect(screen.getByLabelText("Wi-Fi password")).toHaveValue("");
    await waitFor(() =>
      expect(
        screen.queryByAltText("Generated Wi-Fi QR code preview"),
      ).not.toBeInTheDocument(),
    );
    expect(hooks.output).toBe("");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:wifi-preview");
  });

  it("supports WEP and downloads exact SVG and PNG outputs", async () => {
    const user = userEvent.setup();
    const downloads: Array<{ href: string; name: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    render(<WifiQrGenerator locale="en" />);
    await user.type(screen.getByLabelText("Network name (SSID)"), "Legacy");
    await chooseSelectOption(user, "Network type", "WEP");
    await user.type(screen.getByLabelText("Wi-Fi password"), "abcde");
    await user.click(
      screen.getByRole("button", { name: "Generate Wi-Fi QR code" }),
    );
    await screen.findByAltText("Generated Wi-Fi QR code preview");

    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));

    expect(downloads).toEqual([
      { href: "blob:wifi-download", name: "wifi-qr-code.svg" },
      {
        href: "data:image/png;base64,d2lmaQ==",
        name: "wifi-qr-code.png",
      },
    ]);
    expect(hooks.output).toContain("T:WEP");
    expect(hooks.toastSuccess).toHaveBeenCalledTimes(2);
  });

  it("localizes SSID validation and capacity failures", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<WifiQrGenerator locale="en" />);
    await user.type(
      screen.getByLabelText("Network name (SSID)"),
      "x".repeat(33),
    );
    await user.type(screen.getByLabelText("Wi-Fi password"), "password");
    await user.click(
      screen.getByRole("button", { name: "Generate Wi-Fi QR code" }),
    );
    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "must not exceed 32 UTF-8 bytes",
    );

    hooks.create.mockImplementation(() => {
      throw new Error("too big");
    });
    rerender(<WifiQrGenerator locale="zh" />);
    await user.clear(screen.getByLabelText("网络名称（SSID）"));
    await user.type(screen.getByLabelText("网络名称（SSID）"), "有效网络");
    await user.click(screen.getByRole("button", { name: "生成 Wi‑Fi 二维码" }));
    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "超过所选纠错级别",
    );
  });
});
