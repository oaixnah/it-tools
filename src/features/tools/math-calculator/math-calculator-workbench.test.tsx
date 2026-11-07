import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
import { MathCalculatorWorkbench } from "./math-calculator-workbench";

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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("MathCalculatorWorkbench", () => {
  it("calculates percentage workflows and switches operations", async () => {
    const user = userEvent.setup();
    render(<MathCalculatorWorkbench locale="en" />);

    expect(await readSelectOptions(user, "Calculation category")).toEqual([
      "Percentage",
      "Ratio",
      "Average",
      "Combinatorics",
    ]);
    expect(screen.getByLabelText("Operation")).toHaveTextContent(
      "Percentage of a value",
    );
    await user.type(screen.getByLabelText("Percentage"), "12.5");
    await user.type(screen.getByLabelText("Value"), "80");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Result")).toHaveValue("10");
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "percentage-of",
        snapshot: expect.objectContaining({ kind: "math-calculator" }),
      }),
    );
    await waitFor(() => {
      expect(hooks.output).toContain(
        "Operation: percentage-of\nPercentage: 12.5\nValue: 80\nResult: 10",
      );
    });

    await chooseSelectOption(user, "Operation", "Percentage change");
    await user.type(screen.getByLabelText("Original value"), "-100");
    await user.type(screen.getByLabelText("Current value"), "-50");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Result")).toHaveValue("50");
  });

  it("covers ratio, average, and exact combinatorics modes", async () => {
    const user = userEvent.setup();
    render(<MathCalculatorWorkbench locale="en" />);

    await chooseSelectOption(user, "Calculation category", "Ratio");
    await user.type(screen.getByLabelText("Left ratio term"), "12");
    await user.type(screen.getByLabelText("Right ratio term"), "18");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Simplified ratio")).toHaveValue("2:3");

    await chooseSelectOption(user, "Calculation category", "Average");
    expect(screen.getByLabelText("Value list")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    await user.type(
      screen.getByLabelText("Value list"),
      "10000000000000000, 1\n-10000000000000000",
    );
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Count")).toHaveValue("3");
    expect(screen.getByLabelText("Sum")).toHaveValue("1");
    expect(screen.getByLabelText("Mean")).toHaveValue("0.333333333333");

    await chooseSelectOption(user, "Calculation category", "Combinatorics");
    await user.type(screen.getByLabelText("n"), "100");
    await user.type(screen.getByLabelText("r"), "3");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.getByLabelText("Result")).toHaveValue("161700");
  });

  it("localizes strict field errors", async () => {
    const user = userEvent.setup();
    render(<MathCalculatorWorkbench locale="zh" />);

    await chooseSelectOption(user, "计算方式", "求占比");
    await user.type(screen.getByLabelText("部分"), "1");
    await user.type(screen.getByLabelText("总体"), "0");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent("除数不能为零");

    await chooseSelectOption(user, "计算类别", "比例");
    await user.type(screen.getByLabelText("比例左项"), "-1");
    await user.type(screen.getByLabelText("比例右项"), "2");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "比例项必须是大于零的有效数值",
    );
  });

  it("captures only safe mode settings and validates presets", () => {
    render(<MathCalculatorWorkbench locale="en" />);

    expect(hooks.presetAdapter).toMatchObject({
      kind: "math-calculator",
      version: 1,
    });
    expect(hooks.presetAdapter?.capture()).toEqual({
      mode: "percentage",
      operation: "percentage-of",
    });
    expect(
      hooks.presetAdapter?.apply({
        mode: "percentage",
        operation: "combination",
      }),
    ).toBe(false);

    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          mode: "combinatorics",
          operation: "factorial",
        }),
      ).toBe(true);
    });
    expect(screen.getByLabelText("Calculation category")).toHaveTextContent(
      "Combinatorics",
    );
    expect(screen.getByLabelText("Operation")).toHaveTextContent("Factorial");
    expect(screen.getByLabelText("n")).toHaveValue("");
  });

  it("restores history, reproduces output, and clears state", async () => {
    const user = userEvent.setup();
    render(<MathCalculatorWorkbench locale="en" />);

    expect(hooks.historyAdapter?.hasContent()).toBe(false);
    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "math-calculator",
        state: {
          settings: {
            mode: "ratio",
            operation: "solve",
          },
          inputs: {
            percentage: "",
            value: "",
            part: "",
            whole: "",
            original: "",
            current: "",
            left: "2.5",
            right: "4",
            targetLeft: "10",
            values: "",
            n: "",
            r: "",
          },
        },
      });
    });
    expect(screen.getByLabelText("Target left term")).toHaveValue("10");
    expect(screen.getByLabelText("Result")).toHaveValue("16");
    await waitFor(() =>
      expect(hooks.output).toContain("Target left: 10\nResult: 16"),
    );
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    fireEvent.change(screen.getByLabelText("Target left term"), {
      target: { value: "10" },
    });
    expect(screen.getByLabelText("Result")).toHaveValue("16");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Target left term")).toHaveValue("");
    expect(screen.queryByLabelText("Result")).toBeNull();
    expect(hooks.historyAdapter?.hasContent()).toBe(false);
  });

  it("copies results and reports and downloads the stable report", async () => {
    const user = userEvent.setup();
    let downloadName = "";
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:math-calculator");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<MathCalculatorWorkbench locale="en" />);

    await user.type(screen.getByLabelText("Percentage"), "25");
    await user.type(screen.getByLabelText("Value"), "80");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    await user.click(screen.getByRole("button", { name: "Copy result" }));
    expect(await navigator.clipboard.readText()).toBe("20");

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(await navigator.clipboard.readText()).toContain(
      "Mode: percentage\nOperation: percentage-of\nPercentage: 25\nValue: 80\nResult: 20",
    );

    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("math-calculator-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
