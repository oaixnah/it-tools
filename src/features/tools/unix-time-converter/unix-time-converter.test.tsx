import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { unixTimeInputCharacterLimit } from "@/lib/tools/unix-time/transform";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { UnixTimeConverter } from "./unix-time-converter";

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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("UnixTimeConverter", () => {
  it("converts fractional Unix seconds and copies every normalized representation", async () => {
    const user = userEvent.setup();
    render(<UnixTimeConverter locale="en" />);

    await user.type(screen.getByLabelText("Time value"), "1704067200.123");
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(screen.getByLabelText("Unix seconds")).toHaveValue("1704067200.123");
    expect(screen.getByLabelText("Unix milliseconds")).toHaveValue(
      "1704067200123",
    );
    expect(screen.getByLabelText("ISO 8601 (UTC)")).toHaveValue(
      "2024-01-01T00:00:00.123Z",
    );
    expect(screen.getByLabelText("HTTP-date")).toHaveValue(
      "Mon, 01 Jan 2024 00:00:00 GMT",
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "milliseconds are omitted",
    );

    await user.click(screen.getByRole("button", { name: "Copy Unix seconds" }));
    expect(await navigator.clipboard.readText()).toBe("1704067200.123");
    expect(hooks.toastSuccess).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(await navigator.clipboard.readText()).toContain(
      "ISO 8601 (UTC): 2024-01-01T00:00:00.123Z",
    );
    expect(hooks.toastSuccess).toHaveBeenCalledTimes(2);
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ action: "convert" }),
    );
  });

  it("handles explicit milliseconds, negative values, and offset date-times", async () => {
    const user = userEvent.setup();
    render(<UnixTimeConverter locale="en" />);

    await chooseSelectOption(user, "Unix unit", "Milliseconds");
    await user.type(screen.getByLabelText("Time value"), "-1");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Unix seconds")).toHaveValue("-0.001");
    expect(screen.getByLabelText("ISO 8601 (UTC)")).toHaveValue(
      "1969-12-31T23:59:59.999Z",
    );

    await chooseSelectOption(user, "Input format", "Date and time");
    const input = screen.getByLabelText("Time value");
    await user.clear(input);
    await user.type(input, "2024-01-01T08:30:00+08:00");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Unix seconds")).toHaveValue("1704069000");
    expect(screen.getByLabelText("ISO 8601 (UTC)")).toHaveValue(
      "2024-01-01T00:30:00.000Z",
    );
    expect(screen.getByText("RFC 3339")).toBeVisible();
  });

  it("blocks empty input and localizes invalid and oversized errors", async () => {
    const user = userEvent.setup();
    render(<UnixTimeConverter locale="zh" />);

    expect(screen.getByRole("button", { name: "转换" })).toBeDisabled();
    const input = screen.getByLabelText("时间值");
    await user.type(input, "1e3");
    await user.click(screen.getByRole("button", { name: "转换" }));
    expect(screen.getByRole("alert")).toHaveTextContent("时间值格式无效");

    fireEvent.change(input, {
      target: { value: "1".repeat(unixTimeInputCharacterLimit + 1) },
    });
    await user.click(screen.getByRole("button", { name: "转换" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      `不能超过 ${unixTimeInputCharacterLimit} 个字符`,
    );
    expect(screen.getByText(/不会猜测 Unix 单位/u)).toBeVisible();
  });

  it("supports report download, safe presets, history restore, and workspace output", async () => {
    const user = userEvent.setup();
    let downloadName = "";
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:unix-time");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<UnixTimeConverter locale="en" />);

    expect(hooks.presetAdapter?.capture()).toEqual({
      mode: "unix",
      unit: "seconds",
    });
    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          mode: "unix",
          unit: "milliseconds",
        }),
      ).toBe(true);
    });
    expect(screen.getByLabelText("Unix unit")).toHaveTextContent(
      "Milliseconds",
    );
    expect(hooks.presetAdapter?.apply({ mode: "auto", unit: "seconds" })).toBe(
      false,
    );

    await user.type(screen.getByLabelText("Time value"), "0");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    await waitFor(() =>
      expect(hooks.output).toContain(
        "ISO 8601 (UTC): 1970-01-01T00:00:00.000Z",
      ),
    );
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("unix-time-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByLabelText("ISO 8601 (UTC)")).toBeNull();
    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "unix-time-converter",
        state: {
          settings: { mode: "date-time", unit: "seconds" },
          input: "Sun, 06 Nov 1994 08:49:37 GMT",
        },
      });
    });
    expect(screen.getByLabelText("Time value")).toHaveValue(
      "Sun, 06 Nov 1994 08:49:37 GMT",
    );
    expect(screen.getByLabelText("Unix seconds")).toHaveValue("784111777");
    expect(hooks.output).toContain("HTTP-date: Sun, 06 Nov 1994 08:49:37 GMT");
  });
});
