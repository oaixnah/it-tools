import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { GeoQrGenerator } from "./geo-qr-generator";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as ToolPresetAdapter | null,
  output: "",
  recordSuccess: vi.fn(
    async (_event: { snapshot: ToolHistorySnapshot }) => undefined,
  ),
  create: vi.fn(() => ({ version: 4, modules: { size: 33 } })),
  toString: vi.fn(async () => '<svg viewBox="0 0 33 33"><path/></svg>'),
  toDataURL: vi.fn(async () => "data:image/png;base64,Z2Vv"),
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
  hooks.create.mockReturnValue({ version: 4, modules: { size: 33 } });
  hooks.toString.mockClear();
  hooks.toDataURL.mockClear();
  hooks.toastSuccess.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:geo-preview")
    .mockReturnValue("blob:geo-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("GeoQrGenerator", () => {
  it("normalizes coordinates and publishes the geo payload", async () => {
    const user = userEvent.setup();
    render(<GeoQrGenerator locale="en" />);
    await user.type(screen.getByLabelText("Latitude"), "31.230400");
    await user.type(screen.getByLabelText("Longitude"), "121.473700");
    await user.type(
      screen.getByLabelText("Location label (optional)"),
      "People's Square 上海",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate geo QR code" }),
    );
    await expect(
      screen.findByAltText("Generated geo QR code preview"),
    ).resolves.toHaveAttribute("src", "blob:geo-preview");
    expect(screen.getByText("31.2304, 121.4737")).toBeVisible();
    expect(hooks.output).toContain("geo:31.2304,121.4737?q=");
  });

  it("localizes invalid coordinate ranges", async () => {
    const user = userEvent.setup();
    render(<GeoQrGenerator locale="zh" />);
    await user.type(screen.getByLabelText("纬度"), "91");
    await user.type(screen.getByLabelText("经度"), "121.4737");
    await user.click(screen.getByRole("button", { name: "生成位置二维码" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入 -90 到 90 之间、最多六位小数的纬度。",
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
    render(<GeoQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate geo QR code" }),
    );
    await screen.findByAltText("Generated geo QR code preview");
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));
    expect(downloads).toEqual([
      { href: "blob:geo-download", name: "geo-qr-code.svg" },
      { href: "data:image/png;base64,Z2Vv", name: "geo-qr-code.png" },
    ]);
  });

  it("keeps location content out of safe presets", async () => {
    const user = userEvent.setup();
    render(<GeoQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    expect(hooks.presetAdapter?.capture()).toEqual({
      errorCorrectionLevel: "M",
      margin: 4,
      foreground: "#000000",
      background: "#FFFFFF",
    });
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("latitude");
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("longitude");
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("label");
  });

  it("records canonical personal history and restores by regeneration", async () => {
    const user = userEvent.setup();
    render(<GeoQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate geo QR code" }),
    );
    await screen.findByAltText("Generated geo QR code preview");
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      input: { latitude: "31.2304", longitude: "121.4737" },
      snapshot: {
        version: 1,
        kind: "geo-qr-generator",
        state: { latitude: "31.2304", longitude: "121.4737" },
      },
    });
    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Latitude")).toHaveValue("31.2304");
    expect(screen.getByLabelText("Longitude")).toHaveValue("121.4737");
    await screen.findByAltText("Generated geo QR code preview");
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
  });
});
