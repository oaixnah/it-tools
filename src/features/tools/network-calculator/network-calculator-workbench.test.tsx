import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { maximumNetworkInputLength } from "@/lib/tools/network-calculator/transform";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
import { NetworkCalculatorWorkbench } from "./network-calculator-workbench";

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

describe("NetworkCalculatorWorkbench", () => {
  it("calculates required bandwidth and publishes a stable report", async () => {
    const user = userEvent.setup();
    render(<NetworkCalculatorWorkbench locale="en" />);

    expect(await readSelectOptions(user, "Calculation category")).toEqual([
      "Required bandwidth",
      "Download time",
      "Storage capacity",
      "SLA availability",
    ]);
    expect(screen.getByLabelText("Data-size unit")).toHaveTextContent(
      "Gigabyte (GB)",
    );
    expect(screen.getByLabelText("Duration unit")).toHaveTextContent(
      "Second (s)",
    );
    expect(screen.getByLabelText("Bandwidth unit")).toHaveTextContent(
      "Gigabit Per Second (Gbit/s)",
    );

    await user.type(screen.getByLabelText("Data size"), "1");
    await user.type(screen.getByLabelText("Duration"), "8");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Required bandwidth (Gbit/s)")).toHaveValue(
      "1",
    );
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "bandwidth",
        snapshot: expect.objectContaining({ kind: "network-calculator" }),
      }),
    );
    await waitFor(() =>
      expect(hooks.output).toContain(
        "Data size: 1 GB\nDuration: 8 s\nBandwidth: 1 Gbit/s",
      ),
    );
  });

  it("covers download time, storage capacity, and SLA modes", async () => {
    const user = userEvent.setup();
    render(<NetworkCalculatorWorkbench locale="en" />);

    await chooseSelectOption(user, "Calculation category", "Download time");
    await user.type(screen.getByLabelText("Data size"), "1");
    await user.type(screen.getByLabelText("Bandwidth"), "100");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Download duration (s)")).toHaveValue(
      "85.89934592",
    );

    await chooseSelectOption(user, "Calculation category", "Storage capacity");
    await user.type(screen.getByLabelText("Bandwidth"), "25");
    await user.type(screen.getByLabelText("Duration"), "24");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Storage capacity (GB)")).toHaveValue("270");

    await chooseSelectOption(user, "Calculation category", "SLA availability");
    await user.type(screen.getByLabelText("Availability percentage"), "99.99");
    await user.type(screen.getByLabelText("Period"), "30");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Required uptime (min)")).toHaveValue(
      "43195.68",
    );
    expect(screen.getByLabelText("Allowed downtime (min)")).toHaveValue("4.32");
  });

  it("switches SI and IEC units and localizes strict errors", async () => {
    const user = userEvent.setup();
    render(<NetworkCalculatorWorkbench locale="zh" />);

    await chooseSelectOption(user, "计算类别", "下载时间");
    expect(screen.getByLabelText("容量单位")).toHaveTextContent(
      "吉二进制字节 (GiB)",
    );
    await chooseSelectOption(user, "容量单位", "吉字节 (GB)");
    await user.type(screen.getByLabelText("数据量"), "1");
    await user.type(screen.getByLabelText("带宽"), "0");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent("必须大于零");

    await chooseSelectOption(user, "计算类别", "SLA 可用性");
    await user.type(screen.getByLabelText("可用率"), "100.01");
    await user.type(screen.getByLabelText("统计周期"), "30");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent("0 到 100");

    await user.clear(screen.getByLabelText("可用率"));
    fireEvent.change(screen.getByLabelText("可用率"), {
      target: { value: "1".repeat(maximumNetworkInputLength + 1) },
    });
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      `最多 ${maximumNetworkInputLength} 个字符`,
    );
  });

  it("captures safe unit settings and rejects invalid presets", () => {
    render(<NetworkCalculatorWorkbench locale="en" />);

    expect(hooks.presetAdapter).toMatchObject({
      kind: "network-calculator",
      version: 1,
    });
    expect(hooks.presetAdapter?.capture()).toEqual({
      mode: "bandwidth",
      dataSizeUnit: "gigabyte",
      bandwidthUnit: "gigabit-per-second",
      durationUnit: "second",
      periodUnit: "day",
    });
    expect(
      hooks.presetAdapter?.apply({
        mode: "storage",
        dataSizeUnit: "gigabyte",
        bandwidthUnit: "byte-per-second",
        durationUnit: "hour",
        periodUnit: "day",
      }),
    ).toBe(false);

    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          mode: "sla",
          dataSizeUnit: "gigabyte",
          bandwidthUnit: "megabit-per-second",
          durationUnit: "hour",
          periodUnit: "week",
        }),
      ).toBe(true);
    });
    expect(screen.getByLabelText("Calculation category")).toHaveTextContent(
      "SLA availability",
    );
    expect(screen.getByLabelText("Period unit")).toHaveTextContent(
      "Week (week)",
    );
    expect(screen.getByLabelText("Duration unit")).toHaveTextContent(
      "Hour (h)",
    );
  });

  it("restores history, reproduces output, and clears state", async () => {
    const user = userEvent.setup();
    render(<NetworkCalculatorWorkbench locale="en" />);

    expect(hooks.historyAdapter?.hasContent()).toBe(false);
    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "network-calculator",
        state: {
          settings: {
            mode: "storage",
            dataSizeUnit: "gigabyte",
            bandwidthUnit: "megabit-per-second",
            durationUnit: "hour",
            periodUnit: "day",
          },
          inputs: {
            dataSize: "",
            bandwidth: "25",
            duration: "24",
            availabilityPercentage: "",
            period: "",
          },
        },
      });
    });
    expect(screen.getByLabelText("Bandwidth")).toHaveValue("25");
    expect(screen.getByLabelText("Storage capacity (GB)")).toHaveValue("270");
    await waitFor(() => expect(hooks.output).toContain("Data size: 270 GB"));
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    fireEvent.change(screen.getByLabelText("Bandwidth"), {
      target: { value: "25" },
    });
    expect(screen.getByLabelText("Storage capacity (GB)")).toHaveValue("270");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Bandwidth")).toHaveValue("");
    expect(screen.queryByLabelText("Storage capacity (GB)")).toBeNull();
    expect(hooks.historyAdapter?.hasContent()).toBe(false);
  });

  it("copies results and reports and downloads the stable report", async () => {
    const user = userEvent.setup();
    let downloadName = "";
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:network-calculator");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<NetworkCalculatorWorkbench locale="en" />);

    await user.type(screen.getByLabelText("Data size"), "1");
    await user.type(screen.getByLabelText("Duration"), "8");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    await user.click(screen.getByRole("button", { name: "Copy result" }));
    expect(await navigator.clipboard.readText()).toBe("Bandwidth: 1 Gbit/s");

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(await navigator.clipboard.readText()).toContain(
      "Mode: bandwidth\nData size: 1 GB\nDuration: 8 s\nBandwidth: 1 Gbit/s",
    );

    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("network-calculator-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
