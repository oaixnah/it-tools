import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { chooseSelectOption } from "@/test/select";
import { OtpWorkbench } from "./otp-workbench";

const hooks = vi.hoisted(() => ({
  presetAdapter: null as null | {
    kind: string;
    version: number;
    capture: () => unknown;
    apply: (value: unknown) => boolean;
  },
  output: "",
  qrToString: vi.fn(async () => '<svg><path d="M0 0"/></svg>'),
}));

vi.mock("qrcode", () => ({
  default: { toString: hooks.qrToString },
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
      useToolPresetAdapter: (adapter: typeof hooks.presetAdapter) => {
        hooks.presetAdapter = adapter;
      },
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
    };
  },
);

beforeEach(() => {
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.qrToString.mockClear();
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:otp-qr");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("OtpWorkbench", () => {
  it("imports TOTP, verifies the live code, and excludes secrets from presets", async () => {
    const user = userEvent.setup();
    render(<OtpWorkbench locale="en" />);
    const uri =
      "otpauth://totp/Example%3Aalice%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example&algorithm=SHA1&digits=6&period=30";
    await user.type(screen.getByLabelText("Base32 secret or otpauth URI"), uri);
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(screen.getByLabelText("Issuer")).toHaveValue("Example");
    expect(screen.getByLabelText("Account label")).toHaveValue(
      "alice@example.com",
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Current code").textContent).toMatch(
        /^\d{6}$/u,
      ),
    );
    const code = screen.getByLabelText("Current code").textContent!;
    await user.type(screen.getByLabelText("Code to verify"), code);
    await user.click(screen.getByRole("button", { name: "Verify" }));
    await expect(screen.findByText(/Code matches/u)).resolves.toBeVisible();

    const preset = hooks.presetAdapter?.capture();
    expect(preset).toEqual({
      mode: "totp",
      algorithm: "SHA-1",
      digits: 6,
      period: 30,
      window: 1,
    });
    expect(JSON.stringify(preset)).not.toContain("JBSWY3DPEHPK3PXP");
    expect(hooks.output).toBe(code);
  });

  it("generates QR only on request and clears it after configuration changes", async () => {
    const user = userEvent.setup();
    const download = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<OtpWorkbench locale="en" />);
    await user.type(screen.getByLabelText("Issuer"), "Example");
    await user.type(screen.getByLabelText("Account label"), "alice");
    await user.type(
      screen.getByLabelText("Base32 shared secret"),
      "JBSWY3DPEHPK3PXP",
    );
    expect(
      screen.queryByAltText("QR code containing the OTP setup"),
    ).toBeNull();

    await user.click(
      screen.getByRole("button", { name: "Show setup QR code" }),
    );
    await expect(
      screen.findByAltText("QR code containing the OTP setup"),
    ).resolves.toHaveAttribute("src", "blob:otp-qr");
    expect(hooks.qrToString).toHaveBeenCalledWith(
      expect.stringContaining("otpauth://totp/Example%3Aalice"),
      expect.objectContaining({ type: "svg" }),
    );
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    expect(download).toHaveBeenCalledOnce();

    await user.type(screen.getByLabelText("Account label"), "2");
    await waitFor(() =>
      expect(
        screen.queryByAltText("QR code containing the OTP setup"),
      ).toBeNull(),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:otp-qr");
  });

  it("verifies HOTP look-ahead and advances only after confirmation", async () => {
    const user = userEvent.setup();
    render(<OtpWorkbench locale="en" />);
    const uri =
      "otpauth://hotp/Example%3Aalice?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Example&counter=0";
    await user.type(screen.getByLabelText("Base32 secret or otpauth URI"), uri);
    await user.click(screen.getByRole("button", { name: "Import" }));
    await expect(screen.findByLabelText("Counter")).resolves.toHaveValue("0");
    await waitFor(() =>
      expect(screen.getByLabelText("Current code")).toHaveTextContent("755224"),
    );

    await user.type(screen.getByLabelText("Code to verify"), "755224");
    await user.click(screen.getByRole("button", { name: "Verify" }));
    await expect(
      screen.findByText(/Matched counter: 0/u),
    ).resolves.toBeVisible();
    expect(screen.getByLabelText("Counter")).toHaveValue("0");

    await user.click(screen.getByRole("button", { name: "Use next counter" }));
    expect(screen.getByLabelText("Counter")).toHaveValue("1");
    await waitFor(() =>
      expect(screen.getByLabelText("Current code")).toHaveTextContent("287082"),
    );
  });

  it("applies only valid safe settings", async () => {
    const user = userEvent.setup();
    render(<OtpWorkbench locale="en" />);
    await chooseSelectOption(user, "Mode", "HOTP");
    let applied = false;
    act(() => {
      applied =
        hooks.presetAdapter?.apply({
          mode: "hotp",
          algorithm: "SHA-512",
          digits: 8,
          period: 30,
          window: 10,
        }) ?? false;
    });
    expect(applied).toBe(true);
    await waitFor(() =>
      expect(screen.getByLabelText("Algorithm")).toHaveTextContent("SHA-512"),
    );
    expect(screen.getByLabelText("Digits")).toHaveTextContent("8");
    expect(screen.getByLabelText("Verification window")).toHaveValue(10);
    expect(
      hooks.presetAdapter?.apply({
        mode: "hotp",
        algorithm: "SHA-512",
        digits: 8,
        period: 30,
        window: 11,
      }),
    ).toBe(false);
  });
});
