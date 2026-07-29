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
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { CalendarEventQrGenerator } from "./calendar-event-qr-generator";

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
  create: vi.fn(() => ({ version: 9, modules: { size: 53 } })),
  toString: vi.fn(async () => '<svg viewBox="0 0 53 53"><path/></svg>'),
  toDataURL: vi.fn(async () => "data:image/png;base64,Y2FsZW5kYXI="),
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
  hooks.create.mockReturnValue({ version: 9, modules: { size: 53 } });
  hooks.toString.mockClear();
  hooks.toDataURL.mockClear();
  hooks.toastSuccess.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:calendar-preview")
    .mockReturnValue("blob:calendar-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("CalendarEventQrGenerator", () => {
  it("generates a timed iCalendar preview and publishes the payload", async () => {
    const user = userEvent.setup();
    render(<CalendarEventQrGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await chooseSelectOption(user, "Error correction level", "H");
    fireEvent.change(screen.getByLabelText("Margin (modules)"), {
      target: { value: "8" },
    });
    await user.click(
      screen.getByRole("button", {
        name: "Generate calendar event QR code",
      }),
    );

    await expect(
      screen.findByAltText("Generated calendar event QR code preview"),
    ).resolves.toHaveAttribute("src", "blob:calendar-preview");
    expect(hooks.output).toContain(
      "DTSTART;TZID=Asia/Shanghai:20260729T093000\r\n",
    );
    expect(hooks.output).toContain("SUMMARY:Architecture review");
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

  it("switches to inclusive all-day dates and localizes errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CalendarEventQrGenerator locale="en" />);
    await user.type(screen.getByLabelText("Event title"), "Conference");
    await chooseSelectOption(user, "Event type", "All-day event");
    fireEvent.change(screen.getByLabelText("Start date"), {
      target: { value: "2026-07-30" },
    });
    fireEvent.change(screen.getByLabelText("End date (inclusive)"), {
      target: { value: "2026-07-29" },
    });
    await user.click(
      screen.getByRole("button", {
        name: "Generate calendar event QR code",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "not earlier than the start date",
    );

    rerender(<CalendarEventQrGenerator locale="zh" />);
    await user.click(
      screen.getByRole("button", { name: "生成日历事件二维码" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "结束日期必须有效且不早于开始日期。",
    );
    fireEvent.change(screen.getByLabelText("结束日期（包含）"), {
      target: { value: "2026-07-31" },
    });
    await user.click(
      screen.getByRole("button", { name: "生成日历事件二维码" }),
    );
    await screen.findByAltText("生成的日历事件二维码预览");
    expect(hooks.output).toContain(
      "DTSTART;VALUE=DATE:20260730\r\nDTEND;VALUE=DATE:20260801",
    );
  });

  it("invalidates stale output and downloads exact SVG and PNG outputs", async () => {
    const user = userEvent.setup();
    const downloads: Array<{ href: string; name: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    render(<CalendarEventQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", {
        name: "Generate calendar event QR code",
      }),
    );
    await screen.findByAltText("Generated calendar event QR code preview");

    await user.type(screen.getByLabelText("Location"), " changed");
    await waitFor(() =>
      expect(
        screen.queryByAltText("Generated calendar event QR code preview"),
      ).not.toBeInTheDocument(),
    );
    expect(hooks.output).toBe("");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:calendar-preview");

    await user.click(
      screen.getByRole("button", {
        name: "Generate calendar event QR code",
      }),
    );
    await screen.findByAltText("Generated calendar event QR code preview");
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));
    expect(downloads).toEqual([
      {
        href: "blob:calendar-download",
        name: "calendar-event-qr-code.svg",
      },
      {
        href: "data:image/png;base64,Y2FsZW5kYXI=",
        name: "calendar-event-qr-code.png",
      },
    ]);
    expect(hooks.toastSuccess).toHaveBeenCalledTimes(2);
  });

  it("captures only QR appearance in safe presets", async () => {
    const user = userEvent.setup();
    render(<CalendarEventQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await chooseSelectOption(user, "Error correction level", "Q");

    expect(hooks.presetAdapter?.capture()).toEqual({
      errorCorrectionLevel: "Q",
      margin: 4,
      foreground: "#000000",
      background: "#FFFFFF",
    });
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("title");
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
    render(<CalendarEventQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", {
        name: "Generate calendar event QR code",
      }),
    );
    await screen.findByAltText("Generated calendar event QR code preview");

    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "generate",
      input: { title: "Architecture review" },
      snapshot: {
        version: 1,
        kind: "calendar-event-qr-generator",
        state: { title: "Architecture review" },
      },
    });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Event title")).toHaveValue(
      "Architecture review",
    );
    await expect(
      screen.findByAltText("Generated calendar event QR code preview"),
    ).resolves.toBeVisible();
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
  });

  it("supports Ctrl/Cmd+Enter and capacity failures", async () => {
    const user = userEvent.setup();
    render(<CalendarEventQrGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByLabelText("Event title"));
    await user.keyboard("{Control>}{Enter}{/Control}");
    await screen.findByAltText("Generated calendar event QR code preview");

    hooks.create.mockImplementation(() => {
      throw new Error("too large");
    });
    await user.type(screen.getByLabelText("Location"), " changed");
    await user.click(
      screen.getByRole("button", {
        name: "Generate calendar event QR code",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "exceeds QR version 40 capacity",
    );
  });
});
