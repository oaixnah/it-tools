import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { EmailQrGenerator } from "./email-qr-generator";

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
  create: vi.fn(() => ({ version: 5, modules: { size: 37 } })),
  toString: vi.fn(async () => '<svg viewBox="0 0 37 37"><path/></svg>'),
  toDataURL: vi.fn(async () => "data:image/png;base64,ZW1haWw="),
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
  hooks.create.mockReturnValue({ version: 5, modules: { size: 37 } });
  hooks.toString.mockClear();
  hooks.toDataURL.mockClear();
  hooks.toastSuccess.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:email-preview")
    .mockReturnValue("blob:email-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("EmailQrGenerator", () => {
  it("generates a mailto preview and publishes the URI payload", async () => {
    const user = userEvent.setup();
    render(<EmailQrGenerator locale="en" />);
    await user.type(
      screen.getByLabelText("Recipient email"),
      "ada@example.com",
    );
    await user.type(
      screen.getByLabelText("Subject (optional)"),
      "Project update",
    );
    await user.type(
      screen.getByLabelText("Body (optional)"),
      "Review section 2",
    );
    await chooseSelectOption(user, "Error correction level", "H");
    await user.click(
      screen.getByRole("button", { name: "Generate email QR code" }),
    );

    await expect(
      screen.findByAltText("Generated email QR code preview"),
    ).resolves.toHaveAttribute("src", "blob:email-preview");
    expect(hooks.output).toBe(
      "mailto:ada@example.com?subject=Project%20update&body=Review%20section%202",
    );
    expect(hooks.toString).toHaveBeenCalledWith(
      hooks.output,
      expect.objectContaining({ type: "svg", errorCorrectionLevel: "H" }),
    );
  });

  it("invalidates stale output and localizes recipient errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<EmailQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate email QR code" }),
    );
    await screen.findByAltText("Generated email QR code preview");
    await user.type(screen.getByLabelText("Subject (optional)"), " changed");
    await waitFor(() =>
      expect(
        screen.queryByAltText("Generated email QR code preview"),
      ).not.toBeInTheDocument(),
    );
    expect(hooks.output).toBe("");

    rerender(<EmailQrGenerator locale="zh" />);
    await user.clear(screen.getByLabelText("收件人邮箱"));
    await user.type(screen.getByLabelText("收件人邮箱"), "invalid");
    await user.click(screen.getByRole("button", { name: "生成邮件二维码" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入单个有效的收件人邮箱。",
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
    render(<EmailQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate email QR code" }),
    );
    await screen.findByAltText("Generated email QR code preview");
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));

    expect(downloads).toEqual([
      { href: "blob:email-download", name: "email-qr-code.svg" },
      { href: "data:image/png;base64,ZW1haWw=", name: "email-qr-code.png" },
    ]);
    expect(hooks.toastSuccess).toHaveBeenCalledTimes(2);
  });

  it("keeps content out of safe presets", async () => {
    const user = userEvent.setup();
    render(<EmailQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await chooseSelectOption(user, "Error correction level", "Q");
    expect(hooks.presetAdapter?.capture()).toEqual({
      errorCorrectionLevel: "Q",
      margin: 4,
      foreground: "#000000",
      background: "#FFFFFF",
    });
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("recipient");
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

  it("records personal history and restores by regeneration", async () => {
    const user = userEvent.setup();
    render(<EmailQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate email QR code" }),
    );
    await screen.findByAltText("Generated email QR code preview");

    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      input: { recipient: "ada@example.com" },
      snapshot: {
        version: 1,
        kind: "email-qr-generator",
        state: { recipient: "ada@example.com" },
      },
    });
    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Recipient email")).toHaveValue(
      "ada@example.com",
    );
    await screen.findByAltText("Generated email QR code preview");
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
  });
});
