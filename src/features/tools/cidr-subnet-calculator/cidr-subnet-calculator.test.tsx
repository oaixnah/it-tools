import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { CidrSubnetCalculator } from "./cidr-subnet-calculator";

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

describe("CidrSubnetCalculator", () => {
  it("calculates IPv4 and clears stale results when input changes", async () => {
    const user = userEvent.setup();
    render(<CidrSubnetCalculator locale="en" />);

    await user.type(screen.getByLabelText("CIDR network"), "192.0.2.129/24");
    await user.click(screen.getByRole("button", { name: "Calculate" }));

    expect(screen.getByText("192.0.2.0/24")).toBeVisible();
    expect(screen.getByText("255.255.255.0")).toBeVisible();
    expect(screen.queryByText("4294967294")).not.toBeInTheDocument();
    expect(hooks.output).toContain("Canonical CIDR: 192.0.2.0/24");

    await user.type(screen.getByLabelText("CIDR network"), "1");
    expect(screen.queryByText("192.0.2.0/24")).not.toBeInTheDocument();
    expect(hooks.output).toBe("");
  });

  it("localizes errors and keeps IPv6 free of IPv4-only rows", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CidrSubnetCalculator locale="en" />);

    await user.click(screen.getByRole("button", { name: "IPv6 sample" }));
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByText("2001:db8::/64")).toBeVisible();
    expect(screen.queryByText("Subnet mask")).not.toBeInTheDocument();
    expect(screen.queryByText("Usable host count")).not.toBeInTheDocument();

    rerender(<CidrSubnetCalculator locale="zh" />);
    await user.clear(screen.getByLabelText("CIDR 网段"));
    await user.type(screen.getByLabelText("CIDR 网段"), "192.0.2.1/33");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "CIDR 无效；请使用规范地址和十进制前缀",
    );
  });

  it("publishes versioned personal history and restores by recalculation", async () => {
    const user = userEvent.setup();
    render(<CidrSubnetCalculator locale="en" />);

    await user.type(screen.getByLabelText("CIDR network"), "192.0.2.10/31");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "subnet-calculate",
      input: { cidr: "192.0.2.10/31" },
      snapshot: {
        version: 1,
        kind: "cidr-subnet-calculator",
        state: { cidr: "192.0.2.10/31" },
      },
    });

    await user.clear(screen.getByLabelText("CIDR network"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("CIDR network")).toHaveValue("192.0.2.10/31");
    expect(screen.getAllByText("192.0.2.11")).toHaveLength(2);
    expect(screen.getAllByText("2")).toHaveLength(2);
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
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:cidr-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<CidrSubnetCalculator locale="en" />);

    await user.click(screen.getByRole("button", { name: "IPv4 sample" }));
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    await user.click(
      screen.getByRole("button", { name: "Copy value: Canonical CIDR" }),
    );
    expect(writeText).toHaveBeenCalledWith("192.0.2.0/24");

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("CIDR & Subnet Calculation"),
    );

    await user.click(
      screen.getByRole("button", { name: "Download full report" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
