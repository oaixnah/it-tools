import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { calendarDateInputCharacterLimit } from "@/lib/tools/date-difference/transform";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { DateDifferenceWorkbench } from "./date-difference-workbench";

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

describe("DateDifferenceWorkbench", () => {
  it("calculates forward, reverse, same-day, and constrained month-end spans", async () => {
    const user = userEvent.setup();
    render(<DateDifferenceWorkbench locale="en" />);

    const start = screen.getByLabelText("Start date");
    const end = screen.getByLabelText("End date");
    await user.type(start, "2023-11-15");
    await user.type(end, "2025-02-20");
    await user.click(screen.getByRole("button", { name: "Calculate" }));

    expect(screen.getByText("Forward")).toBeVisible();
    expect(screen.getByLabelText("Signed total days")).toHaveValue("463");
    expect(screen.getByLabelText("Absolute total days")).toHaveValue("463");
    expect(screen.getByLabelText("Calendar span")).toHaveValue(
      "1 years, 3 months, 5 days",
    );

    await user.clear(start);
    await user.type(start, "2025-02-20");
    await user.clear(end);
    await user.type(end, "2023-11-15");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByText("Reverse")).toBeVisible();
    expect(screen.getByLabelText("Signed total days")).toHaveValue("-463");

    await user.clear(start);
    await user.type(start, "2024-02-29");
    await user.clear(end);
    await user.type(end, "2024-02-29");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByText("Same day")).toBeVisible();
    expect(screen.getByLabelText("Calendar span")).toHaveValue(
      "0 years, 0 months, 0 days",
    );

    await user.clear(start);
    await user.type(start, "2023-01-31");
    await user.clear(end);
    await user.type(end, "2023-02-28");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Calendar span")).toHaveValue(
      "0 years, 1 months, 0 days",
    );
  });

  it("defaults age to the browser-local date and handles leap-day birthdays", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 6, 27, 12, 0, 0));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<DateDifferenceWorkbench locale="en" />);

    await chooseSelectOption(user, "Calculation type", "Age");
    expect(screen.getByLabelText("As-of date")).toHaveValue("2026-07-27");

    await user.type(screen.getByLabelText("Birth date"), "2000-02-29");
    await user.clear(screen.getByLabelText("As-of date"));
    await user.type(screen.getByLabelText("As-of date"), "2001-02-28");
    await user.click(screen.getByRole("button", { name: "Calculate" }));

    expect(screen.getByLabelText("Complete age")).toHaveValue(
      "1 years, 0 months, 0 days",
    );
    expect(screen.getByLabelText("Total days")).toHaveValue("365");
    expect(
      screen.getByText(/Leap-day birthdays use February 28/u),
    ).toBeVisible();
  });

  it("localizes invalid, oversized, and future-birth-date errors", async () => {
    const user = userEvent.setup();
    render(<DateDifferenceWorkbench locale="zh" />);

    expect(screen.getByRole("button", { name: "计算" })).toBeDisabled();
    const start = screen.getByLabelText("开始日期");
    const end = screen.getByLabelText("结束日期");
    await user.type(start, "2023-02-29");
    await user.type(end, "2024-01-01");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "开始日期无效。请使用 YYYY-MM-DD",
    );

    fireEvent.change(start, {
      target: { value: "1".repeat(calendarDateInputCharacterLimit + 1) },
    });
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      `不能超过 ${calendarDateInputCharacterLimit} 个字符`,
    );

    await chooseSelectOption(user, "计算类型", "年龄");
    await user.type(screen.getByLabelText("出生日期"), "2026-07-28");
    await user.clear(screen.getByLabelText("截至日期"));
    await user.type(screen.getByLabelText("截至日期"), "2026-07-27");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "截至日期不能早于出生日期",
    );
  });

  it("supports safe presets, history restore, clearing, and workspace output", async () => {
    const user = userEvent.setup();
    render(<DateDifferenceWorkbench locale="en" />);

    expect(hooks.presetAdapter?.capture()).toEqual({ mode: "difference" });
    expect(hooks.presetAdapter?.apply({ mode: "calendar" })).toBe(false);
    act(() => {
      expect(hooks.presetAdapter?.apply({ mode: "age" })).toBe(true);
    });
    expect(screen.getByLabelText("Calculation type")).toHaveTextContent("Age");

    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "date-difference",
        state: {
          settings: { mode: "age" },
          firstDate: "2000-05-20",
          secondDate: "2024-03-15",
        },
      });
    });
    expect(screen.getByLabelText("Birth date")).toHaveValue("2000-05-20");
    expect(screen.getByLabelText("Complete age")).toHaveValue(
      "23 years, 9 months, 24 days",
    );
    await waitFor(() =>
      expect(hooks.output).toContain(
        "Complete age: 23 years, 9 months, 24 days",
      ),
    );
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Birth date")).toHaveValue("");
    expect(screen.getByLabelText("As-of date")).toHaveValue("");
    expect(screen.queryByLabelText("Complete age")).toBeNull();
  });

  it("copies values and reports and downloads the structured report", async () => {
    const user = userEvent.setup();
    let downloadName = "";
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:date-difference");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<DateDifferenceWorkbench locale="en" />);

    await user.type(screen.getByLabelText("Start date"), "0001-01-01");
    await user.type(screen.getByLabelText("End date"), "9999-12-31");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "calculate",
        snapshot: expect.objectContaining({ kind: "date-difference" }),
      }),
    );

    await user.click(
      screen.getByRole("button", { name: "Copy Absolute total days" }),
    );
    expect(await navigator.clipboard.readText()).toBe("3652058");
    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(await navigator.clipboard.readText()).toContain(
      "Calendar span: 9998 years, 11 months, 30 days",
    );

    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("date-difference-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
