import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { chooseSelectOption } from "@/test/select";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { ContactQrGenerator } from "./contact-qr-generator";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as ToolPresetAdapter | null,
  output: "",
  recordSuccess: vi.fn(
    async (_event: { snapshot: ToolHistorySnapshot }) => undefined,
  ),
  create: vi.fn(() => ({ version: 8, modules: { size: 49 } })),
  toString: vi.fn(async () => '<svg viewBox="0 0 49 49"><path/></svg>'),
  toDataURL: vi.fn(async () => "data:image/png;base64,Y29udGFjdA=="),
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
  hooks.create.mockReturnValue({ version: 8, modules: { size: 49 } });
  hooks.toString.mockClear();
  hooks.toDataURL.mockClear();
  hooks.toastSuccess.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:contact-preview")
    .mockReturnValue("blob:contact-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("ContactQrGenerator", () => {
  it("generates a structured vCard preview and publishes the payload", async () => {
    const user = userEvent.setup();
    render(<ContactQrGenerator locale="en" />);

    await user.type(screen.getByLabelText("Display name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Family name"), "Lovelace");
    await user.type(screen.getByLabelText("Given name"), "Ada");
    await user.type(screen.getByLabelText("Organization"), "Engines, Ltd");
    await user.type(screen.getByLabelText("Phone"), "+44 20 7946 0958");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Street"), "12 Square");
    await user.type(screen.getByLabelText("City"), "London");
    await user.type(
      screen.getByLabelText("Website URL"),
      "https://example.com",
    );
    await chooseSelectOption(user, "Error correction level", "H");
    fireEvent.change(screen.getByLabelText("Margin (modules)"), {
      target: { value: "8" },
    });
    await user.click(
      screen.getByRole("button", { name: "Generate contact QR code" }),
    );

    await expect(
      screen.findByAltText("Generated contact QR code preview"),
    ).resolves.toHaveAttribute("src", "blob:contact-preview");
    expect(hooks.output).toContain(
      "N:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nORG:Engines\\, Ltd",
    );
    expect(hooks.output).toContain("ADR:;;12 Square;London;;;");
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

  it("invalidates stale output and localizes validation errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ContactQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate contact QR code" }),
    );
    await screen.findByAltText("Generated contact QR code preview");

    await user.type(screen.getByLabelText("Organization"), " changed");
    await waitFor(() =>
      expect(
        screen.queryByAltText("Generated contact QR code preview"),
      ).not.toBeInTheDocument(),
    );
    expect(hooks.output).toBe("");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:contact-preview");

    rerender(<ContactQrGenerator locale="zh" />);
    await user.clear(screen.getByLabelText("邮箱"));
    await user.type(screen.getByLabelText("邮箱"), "invalid");
    await user.click(screen.getByRole("button", { name: "生成联系人二维码" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入有效的邮箱地址。",
    );
  });

  it("downloads exact SVG and PNG outputs", async () => {
    const user = userEvent.setup();
    const downloads: Array<{ href: string; name: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    render(<ContactQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate contact QR code" }),
    );
    await screen.findByAltText("Generated contact QR code preview");

    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));

    expect(downloads).toEqual([
      { href: "blob:contact-download", name: "contact-qr-code.svg" },
      {
        href: "data:image/png;base64,Y29udGFjdA==",
        name: "contact-qr-code.png",
      },
    ]);
    expect(hooks.toastSuccess).toHaveBeenCalledTimes(2);
  });

  it("captures only QR appearance in safe presets", async () => {
    const user = userEvent.setup();
    render(<ContactQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await chooseSelectOption(user, "Error correction level", "Q");

    expect(hooks.presetAdapter?.capture()).toEqual({
      errorCorrectionLevel: "Q",
      margin: 4,
      foreground: "#000000",
      background: "#FFFFFF",
    });
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("displayName");
    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          errorCorrectionLevel: "L",
          margin: 2,
          foreground: "#123456",
          background: "#FEDCBA",
        }),
      ).toBe(true);
    });
    expect(screen.getByLabelText("Margin (modules)")).toHaveValue(2);
  });

  it("records versioned personal history and restores by regeneration", async () => {
    const user = userEvent.setup();
    render(<ContactQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate contact QR code" }),
    );
    await screen.findByAltText("Generated contact QR code preview");

    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "generate",
      input: { displayName: "Ada Lovelace" },
      snapshot: {
        version: 1,
        kind: "contact-qr-generator",
        state: { displayName: "Ada Lovelace" },
      },
    });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Display name")).toHaveValue("Ada Lovelace");
    await expect(
      screen.findByAltText("Generated contact QR code preview"),
    ).resolves.toBeVisible();
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
  });

  it("supports Ctrl/Cmd+Enter and capacity failures", async () => {
    const user = userEvent.setup();
    render(<ContactQrGenerator locale="en" />);
    await user.type(screen.getByLabelText("Display name"), "Keyboard Contact");
    await user.type(
      screen.getByLabelText("Display name"),
      "{Control>}{Enter}{/Control}",
    );
    await screen.findByAltText("Generated contact QR code preview");

    hooks.create.mockImplementation(() => {
      throw new Error("too large");
    });
    await user.type(screen.getByLabelText("Organization"), " changed");
    await user.click(
      screen.getByRole("button", { name: "Generate contact QR code" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "exceeds QR version 40 capacity",
    );
  });
});
