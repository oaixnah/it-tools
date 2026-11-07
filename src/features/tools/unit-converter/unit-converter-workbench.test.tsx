import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { maximumUnitInputLength } from "@/lib/tools/unit-converter/transform";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
import { UnitConverterWorkbench } from "./unit-converter-workbench";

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

describe("UnitConverterWorkbench", () => {
  it("converts the default length units and swaps direction", async () => {
    const user = userEvent.setup();
    render(<UnitConverterWorkbench locale="en" />);

    expect(screen.getByLabelText("Unit category")).toHaveTextContent("Length");
    expect(screen.getByLabelText("From unit")).toHaveTextContent("Meter (m)");
    expect(screen.getByLabelText("To unit")).toHaveTextContent("Foot (ft)");

    await user.type(screen.getByLabelText("Input value"), "1");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Converted value")).toHaveValue(
      "3.28083989501",
    );
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "length",
        snapshot: expect.objectContaining({ kind: "unit-converter" }),
      }),
    );
    await waitFor(() =>
      expect(hooks.output).toContain("Output: 3.28083989501 ft"),
    );

    await user.click(screen.getByRole("button", { name: "Swap units" }));
    expect(screen.getByLabelText("From unit")).toHaveTextContent("Foot (ft)");
    expect(screen.getByLabelText("To unit")).toHaveTextContent("Meter (m)");
    expect(screen.queryByLabelText("Converted value")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Converted value")).toHaveValue("0.3048");
  });

  it("switches category defaults and preserves SI/IEC semantics", async () => {
    const user = userEvent.setup();
    render(<UnitConverterWorkbench locale="en" />);

    expect(await readSelectOptions(user, "Unit category")).toEqual([
      "Length",
      "Area",
      "Mass",
      "Temperature",
      "Speed",
      "Pressure",
      "Energy",
      "Data capacity",
    ]);
    await chooseSelectOption(user, "Unit category", "Data capacity");
    expect(screen.getByLabelText("From unit")).toHaveTextContent(
      "Megabyte (MB)",
    );
    expect(screen.getByLabelText("To unit")).toHaveTextContent(
      "Mebibyte (MiB)",
    );
    await user.type(screen.getByLabelText("Input value"), "1");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Converted value")).toHaveValue(
      "0.953674316406",
    );

    await chooseSelectOption(user, "From unit", "Mebibyte (MiB)");
    await chooseSelectOption(user, "To unit", "Megabyte (MB)");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Converted value")).toHaveValue("1.048576");
  });

  it("converts temperature offsets and localizes strict errors", async () => {
    const user = userEvent.setup();
    render(<UnitConverterWorkbench locale="zh" />);

    await chooseSelectOption(user, "单位类别", "温度");
    expect(screen.getByLabelText("源单位")).toHaveTextContent("摄氏度 (°C)");
    expect(screen.getByLabelText("目标单位")).toHaveTextContent("华氏度 (°F)");
    await user.type(screen.getByLabelText("输入值"), "100");
    await user.click(screen.getByRole("button", { name: "转换" }));
    expect(screen.getByLabelText("换算值")).toHaveValue("212");

    await user.clear(screen.getByLabelText("输入值"));
    fireEvent.change(screen.getByLabelText("输入值"), {
      target: { value: "1".repeat(maximumUnitInputLength + 1) },
    });
    await user.click(screen.getByRole("button", { name: "转换" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      `最多 ${maximumUnitInputLength} 个字符`,
    );

    await user.clear(screen.getByLabelText("输入值"));
    await user.type(screen.getByLabelText("输入值"), "NaN");
    await user.click(screen.getByRole("button", { name: "转换" }));
    expect(screen.getByRole("alert")).toHaveTextContent("输入格式无效");
  });

  it("captures only safe settings and rejects cross-category presets", () => {
    render(<UnitConverterWorkbench locale="en" />);

    expect(hooks.presetAdapter).toMatchObject({
      kind: "unit-converter",
      version: 1,
    });
    expect(hooks.presetAdapter?.capture()).toEqual({
      category: "length",
      fromUnit: "meter",
      toUnit: "foot",
    });
    expect(
      hooks.presetAdapter?.apply({
        category: "length",
        fromUnit: "meter",
        toUnit: "kilogram",
      }),
    ).toBe(false);

    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          category: "pressure",
          fromUnit: "bar",
          toUnit: "kilopascal",
        }),
      ).toBe(true);
    });
    expect(screen.getByLabelText("Unit category")).toHaveTextContent(
      "Pressure",
    );
    expect(screen.getByLabelText("From unit")).toHaveTextContent("Bar (bar)");
    expect(screen.getByLabelText("To unit")).toHaveTextContent(
      "Kilopascal (kPa)",
    );
  });

  it("restores history, preserves restored results, and clears content", async () => {
    const user = userEvent.setup();
    render(<UnitConverterWorkbench locale="en" />);

    expect(hooks.historyAdapter?.hasContent()).toBe(false);
    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "unit-converter",
        state: {
          settings: {
            category: "energy",
            fromUnit: "kilowatt-hour",
            toUnit: "kilojoule",
          },
          input: "2",
        },
      });
    });
    expect(screen.getByLabelText("Input value")).toHaveValue("2");
    expect(screen.getByLabelText("Converted value")).toHaveValue("7200");
    await waitFor(() => expect(hooks.output).toContain("Output: 7200 kJ"));
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    fireEvent.change(screen.getByLabelText("Input value"), {
      target: { value: "2" },
    });
    expect(screen.getByLabelText("Converted value")).toHaveValue("7200");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Input value")).toHaveValue("");
    expect(screen.queryByLabelText("Converted value")).toBeNull();
    expect(hooks.historyAdapter?.hasContent()).toBe(false);
  });

  it("copies values and reports and downloads the stable report", async () => {
    const user = userEvent.setup();
    let downloadName = "";
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:unit-converter");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<UnitConverterWorkbench locale="en" />);

    await user.type(screen.getByLabelText("Input value"), "1");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    await user.click(
      screen.getByRole("button", { name: "Copy converted value" }),
    );
    expect(await navigator.clipboard.readText()).toBe("3.28083989501");

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(await navigator.clipboard.readText()).toContain(
      "Input: 1 m\nOutput: 3.28083989501 ft",
    );

    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("unit-converter-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
