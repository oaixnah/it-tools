import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { IpRangeConverter } from "./ip-range-converter";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  output: "",
  recordSuccess: vi.fn(
    async (_event: { snapshot: ToolHistorySnapshot }) => undefined,
  ),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: hooks.toastError },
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
    };
  },
);

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
});

describe("IpRangeConverter", () => {
  it("converts a non-aligned range and clears stale output", async () => {
    const user = userEvent.setup();
    render(<IpRangeConverter locale="en" />);

    await user.type(screen.getByLabelText("First address"), "192.0.2.5");
    await user.type(screen.getByLabelText("Last address"), "192.0.2.14");
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(screen.getByText("192.0.2.8/30")).toBeVisible();
    expect(screen.getByText("5", { exact: true })).toBeVisible();
    expect(hooks.output).toContain("CIDR count: 5");

    await user.type(screen.getByLabelText("Last address"), "1");
    expect(screen.queryByText("192.0.2.8/30")).not.toBeInTheDocument();
    expect(hooks.output).toBe("");
  });

  it("switches modes while preserving input and localizes range errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<IpRangeConverter locale="en" />);

    await user.click(
      screen.getByRole("button", { name: "CIDR → address range" }),
    );
    await user.click(screen.getByRole("button", { name: "IPv6 sample" }));
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByText("2001:db8::/64")).toBeVisible();
    expect(screen.getByText("2001:db8::ffff:ffff:ffff:ffff")).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Address range → CIDRs" }),
    );
    await user.click(screen.getByRole("button", { name: "IPv4 sample" }));
    await user.click(
      screen.getByRole("button", { name: "CIDR → address range" }),
    );
    expect(screen.getByLabelText("CIDR network")).toHaveValue(
      "2001:db8::abcd/64",
    );

    rerender(<IpRangeConverter locale="zh" />);
    await user.click(screen.getByRole("button", { name: "地址范围 → CIDR" }));
    await user.clear(screen.getByLabelText("起始地址"));
    await user.type(screen.getByLabelText("起始地址"), "192.0.2.2");
    await user.clear(screen.getByLabelText("结束地址"));
    await user.type(screen.getByLabelText("结束地址"), "192.0.2.1");
    await user.click(screen.getByRole("button", { name: "转换" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "起始地址不能大于结束地址",
    );
  });

  it("records and restores versioned personal history", async () => {
    const user = userEvent.setup();
    render(<IpRangeConverter locale="en" />);

    await user.click(
      screen.getByRole("button", { name: "CIDR → address range" }),
    );
    await user.type(screen.getByLabelText("CIDR network"), "192.0.2.129/24");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "cidr-to-ip-range",
      input: { cidr: "192.0.2.129/24" },
      snapshot: {
        version: 1,
        kind: "ip-range-converter",
        state: {
          mode: "cidr-to-range",
          cidr: "192.0.2.129/24",
        },
      },
    });

    await user.clear(screen.getByLabelText("CIDR network"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("CIDR network")).toHaveValue("192.0.2.129/24");
    expect(screen.getByText("192.0.2.0/24")).toBeVisible();
  });

  it("copies values and downloads the deterministic report", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:range-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<IpRangeConverter locale="en" />);

    await user.click(screen.getByRole("button", { name: "IPv4 sample" }));
    await user.click(screen.getByRole("button", { name: "Convert" }));
    await user.click(
      screen.getByRole("button", {
        name: "Copy value: Minimal CIDR set",
      }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("192.0.2.8/30"),
    );

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("IP Range Conversion"),
    );
    await user.click(
      screen.getByRole("button", { name: "Download full report" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
