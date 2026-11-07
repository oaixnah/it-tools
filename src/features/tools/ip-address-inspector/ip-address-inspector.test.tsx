import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { IpAddressInspector } from "./ip-address-inspector";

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

describe("IpAddressInspector", () => {
  it("inspects IPv6 and clears stale results when input changes", async () => {
    const user = userEvent.setup();
    render(<IpAddressInspector locale="en" />);

    await user.type(screen.getByLabelText("IP address"), "::ffff:192.0.2.128");
    await user.click(screen.getByRole("button", { name: "Inspect" }));

    expect(screen.getByText("::ffff:c000:280")).toBeVisible();
    expect(screen.getByText("IPv4-mapped IPv6")).toBeVisible();
    expect(
      screen.getByText("0x00000000000000000000ffffc0000280"),
    ).toBeVisible();
    expect(hooks.output).toContain("Canonical: ::ffff:c000:280");

    await user.type(screen.getByLabelText("IP address"), "1");
    expect(screen.queryByText("::ffff:c000:280")).not.toBeInTheDocument();
    expect(hooks.output).toBe("");
  });

  it("localizes errors and supports both samples", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<IpAddressInspector locale="en" />);

    await user.click(screen.getByRole("button", { name: "IPv4 sample" }));
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(screen.getAllByText("192.0.2.128")).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "IPv6 sample" }));
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(screen.getByText("2001:db8::8a2e:370:7334")).toBeVisible();

    rerender(<IpAddressInspector locale="zh" />);
    await user.clear(screen.getByLabelText("IP 地址"));
    await user.type(screen.getByLabelText("IP 地址"), "example.com");
    await user.click(screen.getByRole("button", { name: "检查" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "IP 地址无效；请勿包含前缀、zone ID、URL 或主机名。",
    );
  });

  it("publishes versioned personal history and restores by re-inspection", async () => {
    const user = userEvent.setup();
    render(<IpAddressInspector locale="en" />);

    await user.type(screen.getByLabelText("IP address"), "192.0.2.1");
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "address-inspect",
      input: { address: "192.0.2.1" },
      snapshot: {
        version: 1,
        kind: "ip-address-inspector",
        state: { address: "192.0.2.1" },
      },
    });

    await user.clear(screen.getByLabelText("IP address"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("IP address")).toHaveValue("192.0.2.1");
    expect(screen.getByText("1.2.0.192.in-addr.arpa")).toBeVisible();
  });

  it("copies individual values and downloads the deterministic report", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:ip-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<IpAddressInspector locale="en" />);

    await user.type(screen.getByLabelText("IP address"), "192.0.2.1");
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    await user.click(
      screen.getByRole("button", { name: "Copy value: Canonical form" }),
    );
    expect(writeText).toHaveBeenCalledWith("192.0.2.1");

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("IP Address Inspection"),
    );

    await user.click(
      screen.getByRole("button", { name: "Download full report" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
