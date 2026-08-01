import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { PhoneQrGenerator } from "./phone-qr-generator";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as ToolPresetAdapter | null,
  output: "",
  recordSuccess: vi.fn(
    async (_event: { snapshot: ToolHistorySnapshot }) => undefined,
  ),
  create: vi.fn(() => ({ version: 2, modules: { size: 25 } })),
  toString: vi.fn(async () => '<svg viewBox="0 0 25 25"><path/></svg>'),
  toDataURL: vi.fn(async () => "data:image/png;base64,cGhvbmU="),
  toastSuccess: vi.fn(),
}));

vi.mock("qrcode", () => ({
  default: {
    create: hooks.create,
    toString: hooks.toString,
    toDataURL: hooks.toDataURL,
  },
}));
vi.mock("sonner", () => ({ toast: { success: hooks.toastSuccess } }));
vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: hooks.recordSuccess,
    registerRestore: (adapter: typeof hooks.historyAdapter) => {
      hooks.historyAdapter = adapter;
      return () => {
        hooks.historyAdapter = null;
      };
    },
  }),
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
      useToolPresetAdapter: (adapter: ToolPresetAdapter) => {
        hooks.presetAdapter = adapter;
      },
    };
  },
);

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.create.mockReset();
  hooks.create.mockReturnValue({ version: 2, modules: { size: 25 } });
  hooks.toString.mockClear();
  hooks.toDataURL.mockClear();
  hooks.toastSuccess.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:phone-preview")
    .mockReturnValue("blob:phone-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("PhoneQrGenerator", () => {
  it("normalizes a global number and publishes the tel payload", async () => {
    const user = userEvent.setup();
    render(<PhoneQrGenerator locale="en" />);
    await user.type(
      screen.getByLabelText("Global phone number"),
      "+44 20 7946 0958",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate phone QR code" }),
    );
    await expect(
      screen.findByAltText("Generated phone QR code preview"),
    ).resolves.toHaveAttribute("src", "blob:phone-preview");
    expect(screen.getByText("+442079460958")).toBeVisible();
    expect(hooks.output).toBe("tel:+442079460958");
  });

  it("localizes invalid non-global numbers", async () => {
    const user = userEvent.setup();
    render(<PhoneQrGenerator locale="zh" />);
    await user.type(screen.getByLabelText("全局电话号码"), "020 7946 0958");
    await user.click(screen.getByRole("button", { name: "生成电话二维码" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入以 + 开头、含 8–15 位数字的全局 E.164 号码。",
    );
  });

  it("downloads fixed SVG and PNG artifacts", async () => {
    const user = userEvent.setup();
    const downloads: Array<{ href: string; name: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    render(<PhoneQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate phone QR code" }),
    );
    await screen.findByAltText("Generated phone QR code preview");
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));
    expect(downloads).toEqual([
      { href: "blob:phone-download", name: "phone-qr-code.svg" },
      { href: "data:image/png;base64,cGhvbmU=", name: "phone-qr-code.png" },
    ]);
  });

  it("keeps phone content out of safe presets", async () => {
    const user = userEvent.setup();
    render(<PhoneQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    expect(hooks.presetAdapter?.capture()).toEqual({
      errorCorrectionLevel: "M",
      margin: 4,
      foreground: "#000000",
      background: "#FFFFFF",
    });
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("phoneNumber");
  });

  it("records canonical personal history and restores by regeneration", async () => {
    const user = userEvent.setup();
    render(<PhoneQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate phone QR code" }),
    );
    await screen.findByAltText("Generated phone QR code preview");
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      input: { phoneNumber: "+442079460958" },
      snapshot: {
        version: 1,
        kind: "phone-qr-generator",
        state: { phoneNumber: "+442079460958" },
      },
    });
    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Global phone number")).toHaveValue(
      "+442079460958",
    );
    await screen.findByAltText("Generated phone QR code preview");
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
  });
});
