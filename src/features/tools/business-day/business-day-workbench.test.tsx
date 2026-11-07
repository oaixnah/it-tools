import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { businessDayHolidayLimit } from "@/lib/tools/business-day/transform";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { BusinessDayWorkbench } from "./business-day-workbench";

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

describe("BusinessDayWorkbench", () => {
  it("counts forward, reverse, and same-day inclusive ranges", async () => {
    const user = userEvent.setup();
    render(<BusinessDayWorkbench locale="en" />);

    expect(screen.getByLabelText("Holidays")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );

    const start = screen.getByLabelText("Start date");
    const end = screen.getByLabelText("End date");
    await user.type(start, "2024-07-01");
    await user.type(end, "2024-07-07");
    await user.click(screen.getByRole("button", { name: "Calculate" }));

    expect(screen.getByText("Forward")).toBeVisible();
    expect(screen.getByLabelText("Business days")).toHaveValue("5");
    expect(screen.getByLabelText("Calendar days (inclusive)")).toHaveValue("7");
    expect(screen.getByLabelText("Weekend days")).toHaveValue("2");
    expect(screen.getByLabelText("Holiday days")).toHaveValue("0");

    await user.clear(start);
    await user.type(start, "2024-07-07");
    await user.clear(end);
    await user.type(end, "2024-07-01");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByText("Reverse")).toBeVisible();
    expect(screen.getByLabelText("Business days")).toHaveValue("5");

    await user.clear(start);
    await user.type(start, "2024-07-06");
    await user.clear(end);
    await user.type(end, "2024-07-06");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByText("No movement")).toBeVisible();
    expect(screen.getByLabelText("Business days")).toHaveValue("0");
    expect(screen.getByLabelText("Weekend days")).toHaveValue("1");
  });

  it("applies custom weekends and deduplicated holidays", async () => {
    const user = userEvent.setup();
    render(<BusinessDayWorkbench locale="en" />);

    await user.click(screen.getByLabelText("Saturday"));
    await user.click(screen.getByLabelText("Sunday"));
    await user.type(screen.getByLabelText("Start date"), "2024-07-01");
    await user.type(screen.getByLabelText("End date"), "2024-07-07");
    await user.type(
      screen.getByLabelText("Holidays"),
      "2024-07-03\n2024-07-03\n2024-07-06",
    );
    await user.click(screen.getByRole("button", { name: "Calculate" }));

    expect(screen.getByLabelText("Business days")).toHaveValue("5");
    expect(screen.getByLabelText("Weekend days")).toHaveValue("0");
    expect(screen.getByLabelText("Holiday days")).toHaveValue("2");

    await user.click(screen.getByLabelText("Wednesday"));
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Business days")).toHaveValue("5");
    expect(screen.getByLabelText("Weekend days")).toHaveValue("1");
    expect(screen.getByLabelText("Holiday days")).toHaveValue("1");
  });

  it("shifts positive, negative, and zero business days from local today", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 6, 27, 12, 0, 0));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<BusinessDayWorkbench locale="en" />);

    await chooseSelectOption(user, "Calculation type", "Date shift");
    const start = screen.getByLabelText("Start date");
    const amount = screen.getByLabelText("Business days to shift");
    expect(start).toHaveValue("2026-07-27");

    await user.clear(start);
    await user.type(start, "2024-07-05");
    await user.type(amount, "2");
    await user.type(screen.getByLabelText("Holidays"), "2024-07-08");
    expect(screen.getByLabelText("Saturday")).toHaveAttribute(
      "data-state",
      "checked",
    );
    expect(screen.getByLabelText("Sunday")).toHaveAttribute(
      "data-state",
      "checked",
    );
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Requested business days")).toHaveValue("2");
    expect(screen.getByLabelText("Result date")).toHaveValue("2024-07-10");
    expect(screen.getByLabelText("Calendar days traversed")).toHaveValue("5");
    expect(screen.getByLabelText("Skipped weekend days")).toHaveValue("2");
    expect(screen.getByLabelText("Skipped holiday days")).toHaveValue("1");

    await user.clear(start);
    await user.type(start, "2024-07-08");
    await user.clear(amount);
    await user.type(amount, "-1");
    await user.clear(screen.getByLabelText("Holidays"));
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByText("Reverse")).toBeVisible();
    expect(screen.getByLabelText("Result date")).toHaveValue("2024-07-05");

    await user.clear(amount);
    await user.type(amount, "0");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByText("No movement")).toBeVisible();
    expect(screen.getByLabelText("Result date")).toHaveValue("2024-07-08");
    expect(screen.getByLabelText("Calendar days traversed")).toHaveValue("0");
  });

  it("localizes invalid inputs, calendar configuration, limits, and overflow", async () => {
    const user = userEvent.setup();
    render(<BusinessDayWorkbench locale="zh" />);

    await user.type(screen.getByLabelText("开始日期"), "2023-02-29");
    await user.type(screen.getByLabelText("结束日期"), "2024-01-01");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "开始日期无效。请使用 YYYY-MM-DD",
    );

    await user.clear(screen.getByLabelText("开始日期"));
    await user.type(screen.getByLabelText("开始日期"), "2024-01-01");
    for (const label of [
      "周一",
      "周二",
      "周三",
      "周四",
      "周五",
      "周六",
      "周日",
    ]) {
      if (!screen.getByLabelText(label).hasAttribute("data-state")) continue;
      const checkbox = screen.getByLabelText(label);
      if (checkbox.getAttribute("data-state") !== "checked") {
        await user.click(checkbox);
      }
    }
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "不能把一周七天全部设为周末",
    );

    for (const label of ["周一", "周二", "周三", "周四", "周五"]) {
      await user.click(screen.getByLabelText(label));
    }
    fireEvent.change(screen.getByLabelText("节假日"), {
      target: {
        value: Array.from(
          { length: businessDayHolidayLimit + 1 },
          () => "2024-01-01",
        ).join("\n"),
      },
    });
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      `节假日不能超过 ${businessDayHolidayLimit} 行`,
    );

    await chooseSelectOption(user, "计算类型", "日期推算");
    await user.clear(screen.getByLabelText("开始日期"));
    await user.type(screen.getByLabelText("开始日期"), "9999-12-31");
    await user.type(screen.getByLabelText("推算工作日数"), "1.5");
    await user.clear(screen.getByLabelText("节假日"));
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent("必须是安全整数");

    await user.clear(screen.getByLabelText("推算工作日数"));
    await user.type(screen.getByLabelText("推算工作日数"), "1");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "推算结果超出 0001-01-01 至 9999-12-31",
    );
  });

  it("supports safe presets, complete history restore, clearing, and workspace output", async () => {
    const user = userEvent.setup();
    render(<BusinessDayWorkbench locale="en" />);

    expect(hooks.presetAdapter?.capture()).toEqual({
      mode: "count",
      weekendDays: [6, 7],
    });
    expect(
      hooks.presetAdapter?.apply({
        mode: "shift",
        weekendDays: [1, 1],
      }),
    ).toBe(false);
    expect(
      hooks.presetAdapter?.apply({
        mode: "shift",
        weekendDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    ).toBe(false);
    act(() => {
      expect(
        hooks.presetAdapter?.apply({ mode: "shift", weekendDays: [] }),
      ).toBe(true);
    });
    expect(screen.getByLabelText("Calculation type")).toHaveTextContent(
      "Date shift",
    );
    expect(hooks.historyAdapter?.hasContent()).toBe(false);

    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "business-day",
        state: {
          settings: { mode: "count", weekendDays: [6, 7] },
          firstDate: "2024-07-01",
          secondValue: "2024-07-07",
          holidays: "2024-07-04",
        },
      });
    });
    expect(screen.getByLabelText("Start date")).toHaveValue("2024-07-01");
    expect(screen.getByLabelText("Holidays")).toHaveValue("2024-07-04");
    expect(screen.getByLabelText("Business days")).toHaveValue("4");
    await waitFor(() => expect(hooks.output).toContain("Business days: 4"));
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Start date")).toHaveValue("");
    expect(screen.getByLabelText("End date")).toHaveValue("");
    expect(screen.getByLabelText("Holidays")).toHaveValue("");
    expect(screen.queryByLabelText("Business days")).toBeNull();
  });

  it("records history and copies and downloads the stable report", async () => {
    const user = userEvent.setup();
    let downloadName = "";
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:business-day");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<BusinessDayWorkbench locale="en" />);

    await user.type(screen.getByLabelText("Start date"), "2024-07-01");
    await user.type(screen.getByLabelText("End date"), "2024-07-07");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "count",
        snapshot: expect.objectContaining({ kind: "business-day" }),
      }),
    );

    await user.click(
      screen.getByRole("button", { name: "Copy Business days" }),
    );
    expect(await navigator.clipboard.readText()).toBe("5");
    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(await navigator.clipboard.readText()).toContain(
      "Boundary: inclusive",
    );

    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("business-day-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
