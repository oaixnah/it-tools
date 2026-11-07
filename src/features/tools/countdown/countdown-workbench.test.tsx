import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { timeZoneInputCharacterLimit } from "@/lib/tools/time-zone/transform";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { CountdownWorkbench } from "./countdown-workbench";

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

describe("CountdownWorkbench", () => {
  it("refreshes from Date.now and crosses from future to past", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-07-27T00:00:00.000Z"));
    render(<CountdownWorkbench locale="en" />);

    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          targetTimeZone: "UTC",
          disambiguation: "reject",
        }),
      ).toBe(true);
    });
    fireEvent.change(screen.getByLabelText("Target local date and time"), {
      target: { value: "2026-07-27T00:00:01.500" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    expect(screen.getByText("Until target")).toBeVisible();
    expect(screen.getByText("1", { selector: ".text-xl" })).toBeVisible();
    expect(screen.getByText("500", { selector: ".text-xl" })).toBeVisible();

    act(() => vi.advanceTimersByTime(2_000));
    expect(screen.getByText("Since target")).toBeVisible();
    expect(screen.getByLabelText("Signed difference milliseconds")).toHaveValue(
      "-500",
    );
    expect(hooks.recordSuccess).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(hooks.output).toContain("Signed difference milliseconds: -500"),
    );
  });

  it("shows now and past results and stops when input changes", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-07-27T00:00:00.000Z"));
    render(<CountdownWorkbench locale="en" />);

    act(() => {
      hooks.presetAdapter?.apply({
        targetTimeZone: "UTC",
        disambiguation: "reject",
      });
    });
    const input = screen.getByLabelText("Target local date and time");
    fireEvent.change(input, { target: { value: "2026-07-27T00:00:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("Target time")).toBeVisible();

    fireEvent.change(input, { target: { value: "2026-07-26T23:59:59" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("Since target")).toBeVisible();

    fireEvent.change(input, { target: { value: "2026-07-26T23:59:599" } });
    expect(screen.queryByText("Since target")).toBeNull();
    act(() => vi.advanceTimersByTime(2_000));
    expect(
      screen.queryByLabelText("Signed difference milliseconds"),
    ).toBeNull();
  });

  it("handles DST candidates, explicit resolution, and nonexistent times", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2024-01-01T00:00:00.000Z"));
    render(<CountdownWorkbench locale="en" />);

    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          targetTimeZone: "America/New_York",
          disambiguation: "reject",
        }),
      ).toBe(true);
    });
    const input = screen.getByLabelText("Target local date and time");
    fireEvent.change(input, { target: { value: "2024-11-03T01:30:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("Repeated target local time")).toBeVisible();
    expect(screen.getByText(/2024-11-03T01:30:00.*-04:00/u)).toBeVisible();
    expect(screen.getByText(/2024-11-03T01:30:00.*-05:00/u)).toBeVisible();

    fireEvent.click(
      screen.getByRole("button", { name: "Use earlier candidate" }),
    );
    expect(
      screen.getByText(
        "The repeated time was explicitly resolved to the earlier instant.",
      ),
    ).toBeVisible();
    expect(
      (screen.getByLabelText("Target offset date-time") as HTMLInputElement)
        .value,
    ).toMatch(/^2024-11-03T01:30:00.*-04:00$/u);

    act(() => {
      hooks.presetAdapter?.apply({
        targetTimeZone: "America/New_York",
        disambiguation: "reject",
      });
    });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Use later candidate" }),
    );
    expect(
      screen.getByText(
        "The repeated time was explicitly resolved to the later instant.",
      ),
    ).toBeVisible();
    expect(
      (screen.getByLabelText("Target offset date-time") as HTMLInputElement)
        .value,
    ).toMatch(/^2024-11-03T01:30:00.*-05:00$/u);

    fireEvent.change(input, { target: { value: "2024-03-10T02:30:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("Target local time does not exist")).toBeVisible();
  });

  it("localizes errors and supports safe presets and history restore", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-07-27T00:00:00.000Z"));
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "Asia/Shanghai",
    } as Intl.ResolvedDateTimeFormatOptions);
    render(<CountdownWorkbench locale="zh" />);

    expect(hooks.presetAdapter?.capture()).toEqual({
      targetTimeZone: "Asia/Shanghai",
      disambiguation: "reject",
    });
    expect(
      hooks.presetAdapter?.apply({
        targetTimeZone: "Invalid/Zone",
        disambiguation: "reject",
      }),
    ).toBe(false);

    const input = screen.getByLabelText("目标当地日期时间");
    fireEvent.change(input, { target: { value: "2023-02-29T10:00:00" } });
    fireEvent.click(screen.getByRole("button", { name: "开始" }));
    expect(screen.getByRole("alert")).toHaveTextContent("目标当地日期时间无效");

    fireEvent.change(input, {
      target: { value: "1".repeat(timeZoneInputCharacterLimit + 1) },
    });
    fireEvent.click(screen.getByRole("button", { name: "开始" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      `不能超过 ${timeZoneInputCharacterLimit} 个字符`,
    );

    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "countdown",
        state: {
          settings: { targetTimeZone: "UTC", disambiguation: "reject" },
          targetLocalDateTime: "2026-07-28T00:00:00",
        },
      });
    });
    expect(input).toHaveValue("2026-07-28T00:00:00");
    expect(screen.getByText("距离目标")).toBeVisible();
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByLabelText("有符号毫秒差")).toHaveValue("86399000");
    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          targetTimeZone: "Asia/Shanghai",
          disambiguation: "later",
        }),
      ).toBe(true);
    });
    expect(screen.queryByLabelText("有符号毫秒差")).toBeNull();
    expect(screen.getByLabelText("重复时间策略")).toHaveTextContent(
      "使用较晚时刻",
    );
    fireEvent.click(screen.getByRole("button", { name: "清空" }));
    expect(input).toHaveValue("");
    expect(screen.queryByLabelText("有符号毫秒差")).toBeNull();
  });

  it("copies values and reports and downloads the current report", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-07-27T00:00:00.000Z"));
    let downloadName = "";
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", {
      ...navigator,
      clipboard: { writeText },
    });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:countdown");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<CountdownWorkbench locale="en" />);

    act(() => {
      hooks.presetAdapter?.apply({
        targetTimeZone: "UTC",
        disambiguation: "reject",
      });
    });
    fireEvent.change(screen.getByLabelText("Target local date and time"), {
      target: { value: "2026-07-28T00:00:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    fireEvent.click(
      screen.getByRole("button", {
        name: "Copy Absolute difference milliseconds",
      }),
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("86400000"));
    fireEvent.click(screen.getByRole("button", { name: "Copy full report" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenLastCalledWith(
        expect.stringContaining("Duration: 1 days, 0 hours"),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("countdown-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
