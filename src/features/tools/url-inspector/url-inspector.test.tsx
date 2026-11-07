import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { UrlInspector } from "./url-inspector";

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

describe("UrlInspector", () => {
  it("inspects, compares, and clears stale results when either input changes", async () => {
    const user = userEvent.setup();
    render(<UrlInspector locale="en" />);

    await user.type(
      screen.getByLabelText("Primary URL"),
      "https://example.com/path?a=1&a=2#one",
    );
    await user.type(
      screen.getByLabelText("Comparison URL (optional)"),
      "https://example.com/path?a=1&a=2#two",
    );
    await user.click(screen.getByRole("button", { name: "Inspect URLs" }));

    expect(screen.getByText("Same resource without fragment")).toBeVisible();
    expect(screen.getAllByText("Yes")).toHaveLength(2);
    expect(screen.getAllByText('"a" = "1"')).toHaveLength(2);
    expect(hooks.output).toContain("Same resource without fragment: yes");

    await user.type(screen.getByLabelText("Comparison URL (optional)"), "x");
    expect(
      screen.queryByText("Same resource without fragment"),
    ).not.toBeInTheDocument();
    expect(hooks.output).toBe("");
  });

  it("supports primary-only inspection and localizes comparison errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<UrlInspector locale="en" />);

    await user.type(
      screen.getByLabelText("Primary URL"),
      "https://example.com",
    );
    await user.click(screen.getByRole("button", { name: "Inspect URLs" }));
    expect(screen.getByText("https://example.com/")).toBeVisible();
    expect(screen.queryByText("Comparison results")).not.toBeInTheDocument();

    rerender(<UrlInspector locale="zh" />);
    await user.type(screen.getByLabelText("比较 URL（可选）"), "ftp://host");
    await user.click(screen.getByRole("button", { name: "检查 URL" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "比较 URL：仅支持不含嵌入式用户名或密码的绝对 HTTP(S) URL。",
    );
  });

  it("publishes session history and restores by re-inspection", async () => {
    const user = userEvent.setup();
    render(<UrlInspector locale="en" />);
    await user.click(
      screen.getByRole("button", { name: "Load comparison sample" }),
    );
    await user.click(screen.getByRole("button", { name: "Inspect URLs" }));

    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "url-inspect",
      snapshot: {
        version: 1,
        kind: "url-inspector",
        state: {
          primaryUrl: "https://example.com/docs?q=one&q=two#overview",
          comparisonUrl: "HTTPS://EXAMPLE.COM:443/docs?q=one&q=two#details",
        },
      },
    });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Primary URL")).toHaveValue(
      "https://example.com/docs?q=one&q=two#overview",
    );
    expect(screen.getByText("Same origin")).toBeVisible();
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
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:url-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<UrlInspector locale="en" />);

    await user.type(
      screen.getByLabelText("Primary URL"),
      "https://example.com/path?q=1",
    );
    await user.click(screen.getByRole("button", { name: "Inspect URLs" }));
    const primary = screen.getByRole("region", {
      name: "Primary URL Inspection results",
    });
    await user.click(
      within(primary).getByRole("button", {
        name: "Copy value: Primary URL Origin",
      }),
    );
    expect(writeText).toHaveBeenCalledWith("https://example.com");

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("URL Inspection Report"),
    );
    await user.click(
      screen.getByRole("button", { name: "Download full report" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
