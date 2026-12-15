import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
import { CronWorkbench } from "./cron-workbench";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as null | {
    kind: string;
    version: number;
    capture: () => unknown;
    apply: (value: unknown) => boolean;
  },
  output: "",
  recordSuccess: vi.fn(async () => undefined),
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
      useToolPresetAdapter: (adapter: typeof hooks.presetAdapter) => {
        hooks.presetAdapter = adapter;
      },
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
    };
  },
);

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("CronWorkbench", () => {
  it("parses an expression, previews executions, and publishes a report", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<CronWorkbench locale="en" />);
    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          mode: "expression",
          timeZone: "Asia/Shanghai",
          count: 5,
        }),
      ).toBe(true);
    });

    expect(await readSelectOptions(user, "Input mode")).toEqual([
      "Full expression",
      "Five-field builder",
    ]);
    expect(screen.getByLabelText("Cron expression")).toHaveAttribute(
      "maxlength",
      "512",
    );
    expect(screen.getByLabelText("Preview count")).toHaveAttribute(
      "data-control-size",
      "sm",
    );
    await user.type(screen.getByLabelText("Cron expression"), "*/15 * * * *");
    await user.clear(screen.getByLabelText("Reference instant"));
    await user.type(
      screen.getByLabelText("Reference instant"),
      "2026-01-01T00:15:00Z",
    );
    await user.click(screen.getByRole("button", { name: "Parse and preview" }));

    expect(screen.getByLabelText("Normalized expression")).toHaveValue(
      "*/15 * * * *",
    );
    expect(screen.getByText("2026-01-01T00:30:00.000Z")).toBeVisible();
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "expression",
        snapshot: expect.objectContaining({ kind: "cron" }),
      }),
    );
    await waitFor(() =>
      expect(hooks.output).toContain("Expression: */15 * * * *\nTime zone:"),
    );
  });

  it("builds expressions from five fields and localizes errors", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { rerender } = render(<CronWorkbench locale="en" />);

    await chooseSelectOption(user, "Input mode", "Five-field builder");
    await user.clear(screen.getByLabelText("Minute"));
    await user.type(screen.getByLabelText("Minute"), "0");
    await user.clear(screen.getByLabelText("Hour"));
    await user.type(screen.getByLabelText("Hour"), "9");
    await user.clear(screen.getByLabelText("Day of week"));
    await user.type(screen.getByLabelText("Day of week"), "MON-FRI");
    await user.click(
      screen.getByRole("button", { name: "Generate and preview" }),
    );
    expect(screen.getByLabelText("Normalized expression")).toHaveValue(
      "0 9 * * MON-FRI",
    );

    rerender(<CronWorkbench locale="zh" />);
    await user.clear(screen.getByLabelText("分钟"));
    await user.type(screen.getByLabelText("分钟"), "60");
    await user.click(screen.getByRole("button", { name: "生成并预览" }));
    expect(screen.getByRole("alert")).toHaveTextContent("分钟字段无效");
  });

  it("captures only safe settings and rejects invalid presets", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<CronWorkbench locale="en" />);
    await chooseSelectOption(user, "Input mode", "Five-field builder");
    await user.clear(screen.getByLabelText("Preview count"));
    await user.type(screen.getByLabelText("Preview count"), "3");

    expect(hooks.presetAdapter?.capture()).toEqual(
      expect.objectContaining({
        mode: "builder",
        timeZone: expect.any(String),
        count: 3,
      }),
    );
    expect(
      hooks.presetAdapter?.apply({
        mode: "expression",
        timeZone: "UTC",
        count: 21,
      }),
    ).toBe(false);
  });

  it("restores history with settings and inputs", async () => {
    render(<CronWorkbench locale="en" />);

    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "cron",
        state: {
          settings: { mode: "expression", timeZone: "UTC", count: 1 },
          inputs: {
            expression: "0 12 * * MON",
            fields: {
              minute: "*",
              hour: "*",
              dayOfMonth: "*",
              month: "*",
              dayOfWeek: "*",
            },
            referenceInstant: "2026-01-01T00:00:00Z",
          },
        },
      });
    });

    expect(screen.getByLabelText("Cron expression")).toHaveValue(
      "0 12 * * MON",
    );
    expect(screen.getByLabelText("Normalized expression")).toHaveValue(
      "0 12 * * MON",
    );
  });

  it("copies and downloads the stable report", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:cron");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<CronWorkbench locale="en" />);

    await user.type(screen.getByLabelText("Cron expression"), "0 0 * * *");
    await user.click(screen.getByRole("button", { name: "Parse and preview" }));
    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("Expression: 0 0 * * *"),
    );
    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(click).toHaveBeenCalled();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
