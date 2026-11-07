import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { CidrMatcher } from "./cidr-matcher";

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

vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    ariaLabelledBy,
    placeholder,
    historyControls,
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
    placeholder?: string;
    historyControls?: { label: string };
  }) => (
    <textarea
      aria-labelledby={ariaLabelledBy}
      value={value}
      placeholder={placeholder}
      data-history-controls={historyControls?.label}
      onChange={(event) => onChange?.(event.target.value)}
    />
  ),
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

describe("CidrMatcher", () => {
  it("matches a mixed batch and clears stale output on edit", async () => {
    const user = userEvent.setup();
    render(<CidrMatcher locale="en" />);

    expect(
      screen.getByLabelText("IP addresses (one per line)"),
    ).toHaveAttribute("data-history-controls", "Edit history");

    await user.click(screen.getByRole("button", { name: "IPv4 sample" }));
    await user.click(screen.getByRole("button", { name: "Run" }));

    expect(screen.getByText("192.0.2.0/24")).toBeVisible();
    expect(screen.getAllByText("2", { exact: true }).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Match", { exact: true })).toHaveLength(2);
    expect(screen.getAllByText("No match", { exact: true })).toHaveLength(2);
    expect(hooks.output).toContain("Matches: 2");

    await user.type(
      screen.getByLabelText("IP addresses (one per line)"),
      "\n192.0.2.1",
    );
    expect(screen.queryByText("192.0.2.0/24")).not.toBeInTheDocument();
    expect(hooks.output).toBe("");
  });

  it("compares ranges and localizes cross-version errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CidrMatcher locale="en" />);

    await user.click(
      screen.getByRole("button", { name: "Network relationship" }),
    );
    expect(
      screen.queryByLabelText("IP addresses (one per line)"),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "IPv4 sample" }));
    await user.click(screen.getByRole("button", { name: "Run" }));
    expect(screen.getByText("Partially overlaps")).toBeVisible();

    rerender(<CidrMatcher locale="zh" />);
    await user.click(
      within(screen.getByRole("group", { name: "左侧网络" })).getByRole(
        "button",
        { name: "CIDR" },
      ),
    );
    await user.type(screen.getByLabelText("左侧网络 CIDR"), "192.0.2.0/24");
    await user.click(
      within(screen.getByRole("group", { name: "右侧网络" })).getByRole(
        "button",
        { name: "CIDR" },
      ),
    );
    await user.type(screen.getByLabelText("右侧网络 CIDR"), "2001:db8::/64");
    await user.click(screen.getByRole("button", { name: "运行" }));
    expect(screen.getByRole("alert")).toHaveTextContent("必须使用相同 IP 版本");
  });

  it("records and restores versioned personal history", async () => {
    const user = userEvent.setup();
    render(<CidrMatcher locale="en" />);

    await user.click(screen.getByRole("button", { name: "IPv6 sample" }));
    await user.click(screen.getByRole("button", { name: "Run" }));
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "cidr-membership",
      snapshot: {
        version: 1,
        kind: "cidr-matcher",
        state: {
          mode: "address-membership",
          targetCidr: "2001:db8::abcd/64",
        },
      },
    });

    await user.clear(screen.getByLabelText("Target CIDR"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Target CIDR")).toHaveValue(
      "2001:db8::abcd/64",
    );
    expect(screen.getByText("2001:db8::/64")).toBeVisible();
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
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:matcher-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<CidrMatcher locale="en" />);

    await user.click(screen.getByRole("button", { name: "IPv4 sample" }));
    await user.click(screen.getByRole("button", { name: "Run" }));
    await user.click(
      screen.getByRole("button", {
        name: "Copy value: Canonical target CIDR",
      }),
    );
    expect(writeText).toHaveBeenCalledWith("192.0.2.0/24");
    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("CIDR Address Membership"),
    );
    await user.click(
      screen.getByRole("button", { name: "Download full report" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
