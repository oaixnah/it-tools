import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { listSupportedTimeZones } from "@/lib/tools/time-zone/transform";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { TimeZoneConverter } from "./time-zone-converter";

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

async function chooseTimeZone(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  timeZone: string,
) {
  await user.click(screen.getByRole("combobox", { name: label }));
  const search = screen.getByPlaceholderText("Search IANA time zones…");
  await user.clear(search);
  await user.type(search, timeZone);
  await user.click(screen.getByRole("option", { name: timeZone }));
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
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

describe("TimeZoneConverter", () => {
  it("defaults explicitly from the browser IANA zone to UTC and converts across a date boundary", async () => {
    const user = userEvent.setup();
    render(<TimeZoneConverter locale="en" />);

    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: "Source time zone" }),
      ).toHaveTextContent(
        new Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      ),
    );
    expect(screen.getByRole("button", { name: "Remove UTC" })).toBeVisible();

    await chooseTimeZone(user, "Source time zone", "Asia/Shanghai");
    await chooseTimeZone(user, "Target time zones", "America/New_York");
    await user.keyboard("{Escape}");
    await user.type(
      screen.getByLabelText("Local date and time"),
      "2024-01-01T08:30:00.007",
    );
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(screen.getByLabelText("Absolute instant (ISO 8601)")).toHaveValue(
      "2024-01-01T00:30:00.007Z",
    );
    expect(screen.getByLabelText("Epoch milliseconds")).toHaveValue(
      "1704069000007",
    );
    expect(screen.getByText(/Source: Asia\/Shanghai/u)).toBeVisible();
    expect(screen.getByText(/Targets: America\/New_York/u)).toBeVisible();
    expect(screen.getAllByLabelText("Offset date-time")[0]).toHaveValue(
      "2024-01-01T08:30:00.007+08:00",
    );
    expect(hooks.output).toContain(
      "Target: America/New_York | 2023-12-31T19:30:00.007-05:00",
    );
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ detail: "converted" }),
    );
  });

  it("shows ordered overlap candidates, resolves them explicitly, and reports gaps", async () => {
    const user = userEvent.setup();
    render(<TimeZoneConverter locale="en" />);

    await chooseTimeZone(user, "Source time zone", "America/New_York");
    const input = screen.getByLabelText("Local date and time");
    await user.type(input, "2024-11-03T01:30");
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(screen.getByText("Repeated local time")).toBeVisible();
    expect(
      screen.getAllByLabelText("Absolute instant (ISO 8601)")[0],
    ).toHaveValue("2024-11-03T05:30:00.000Z");
    expect(
      screen.getAllByLabelText("Absolute instant (ISO 8601)")[1],
    ).toHaveValue("2024-11-03T06:30:00.000Z");

    await user.click(
      screen.getByRole("button", { name: "Use later candidate" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "explicitly resolved to the later instant",
    );
    expect(screen.getByLabelText("Absolute instant (ISO 8601)")).toHaveValue(
      "2024-11-03T06:30:00.000Z",
    );
    expect(screen.getByLabelText("Repeated-time policy")).toHaveTextContent(
      "Use later instant",
    );

    await user.clear(input);
    await user.type(input, "2024-03-10T02:30");
    await chooseSelectOption(
      user,
      "Repeated-time policy",
      "Reject and show candidates",
    );
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Local time does not exist",
    );
    expect(hooks.output).toContain("Status: nonexistent");
  });

  it("localizes invalid input and enforces safe target settings", async () => {
    const user = userEvent.setup();
    render(<TimeZoneConverter locale="zh" />);

    const supported = listSupportedTimeZones().slice(0, 12);
    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          sourceTimeZone: "UTC",
          targetTimeZones: supported,
          disambiguation: "reject",
        }),
      ).toBe(true);
    });
    expect(
      screen.getByRole("combobox", { name: "目标时区" }),
    ).toHaveTextContent("12/12");
    expect(
      hooks.presetAdapter?.apply({
        sourceTimeZone: "UTC",
        targetTimeZones: [...supported, "UTC"],
        disambiguation: "reject",
      }),
    ).toBe(false);
    expect(
      hooks.presetAdapter?.apply({
        sourceTimeZone: "Mars/Olympus",
        targetTimeZones: ["UTC"],
        disambiguation: "reject",
      }),
    ).toBe(false);

    const input = screen.getByLabelText("当地日期时间");
    await user.type(input, "2023-02-29T12:00");
    await user.click(screen.getByRole("button", { name: "转换" }));
    expect(screen.getByRole("alert")).toHaveTextContent("当地日期时间无效");
    expect(screen.getByText(/不会被静默调整/u)).toBeVisible();
  });

  it("supports copy, download, safe presets, history restore, and workspace output", async () => {
    const user = userEvent.setup();
    let downloadName = "";
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:time-zone");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<TimeZoneConverter locale="en" />);

    await waitFor(() => expect(hooks.presetAdapter).not.toBeNull());
    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          sourceTimeZone: "UTC",
          targetTimeZones: ["America/New_York"],
          disambiguation: "earlier",
        }),
      ).toBe(true);
    });
    expect(hooks.presetAdapter?.capture()).toEqual({
      sourceTimeZone: "UTC",
      targetTimeZones: ["America/New_York"],
      disambiguation: "earlier",
    });

    await user.type(
      screen.getByLabelText("Local date and time"),
      "2024-01-01T00:00",
    );
    await user.click(screen.getByRole("button", { name: "Convert" }));
    await waitFor(() => expect(hooks.output).toContain("Status: converted"));
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(await navigator.clipboard.readText()).toContain(
      "Target: America/New_York | 2023-12-31T19:00:00.000-05:00",
    );
    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("time-zone-conversion-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "time-zone-converter",
        state: {
          settings: {
            sourceTimeZone: "Asia/Shanghai",
            targetTimeZones: ["UTC"],
            disambiguation: "reject",
          },
          localDateTime: "2024-02-29T12:34:56.007",
        },
      });
    });
    expect(screen.getByLabelText("Local date and time")).toHaveValue(
      "2024-02-29T12:34:56.007",
    );
    expect(screen.getByLabelText("Absolute instant (ISO 8601)")).toHaveValue(
      "2024-02-29T04:34:56.007Z",
    );
    expect(hooks.output).toContain("Target: UTC | 2024-02-29T04:34:56.007Z");
  });

  it("deduplicates targets through selection and blocks conversion without one", async () => {
    const user = userEvent.setup();
    render(<TimeZoneConverter locale="en" />);

    await chooseTimeZone(user, "Target time zones", "UTC");
    await user.keyboard("{Escape}");
    expect(
      screen.getByRole("combobox", { name: "Target time zones" }),
    ).toHaveTextContent("0/12");
    await user.type(
      screen.getByLabelText("Local date and time"),
      "2024-01-01T00:00",
    );
    expect(screen.getByRole("button", { name: "Convert" })).toBeDisabled();

    await chooseTimeZone(user, "Target time zones", "UTC");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Remove UTC" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Convert" })).toBeEnabled();

    fireEvent.change(screen.getByLabelText("Local date and time"), {
      target: { value: "2024-01-01T00:00" },
    });
  });
});
