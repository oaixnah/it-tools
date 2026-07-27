import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { maximumIntegerBitLength } from "@/lib/tools/number-base-converter/transform";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { NumberBaseConverterWorkbench } from "./number-base-converter-workbench";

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

describe("NumberBaseConverterWorkbench", () => {
  it("converts integers to arbitrary selected output bases", async () => {
    const user = userEvent.setup();
    render(<NumberBaseConverterWorkbench locale="en" />);

    fireEvent.change(screen.getByLabelText("Input base"), {
      target: { value: "16" },
    });
    await user.clear(screen.getByLabelText("Output bases"));
    await user.type(screen.getByLabelText("Output bases"), "2, 10, 36");
    await user.type(screen.getByLabelText("Input value"), "FF");
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(screen.getByLabelText("Base 2")).toHaveValue("11111111");
    expect(screen.getByLabelText("Base 10")).toHaveValue("255");
    expect(screen.getByLabelText("Base 36")).toHaveValue("73");
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "integer",
        snapshot: expect.objectContaining({ kind: "number-base-converter" }),
      }),
    );
    await waitFor(() => expect(hooks.output).toContain("Base 36: 73"));
  });

  it("shows two's-complement interpretations and fixed-width shift truncation", async () => {
    const user = userEvent.setup();
    render(<NumberBaseConverterWorkbench locale="en" />);

    await chooseSelectOption(user, "Conversion mode", "Two's complement");
    fireEvent.change(screen.getByLabelText("Input base"), {
      target: { value: "16" },
    });
    await chooseSelectOption(user, "Bit width", "8");
    await user.type(screen.getByLabelText("Input value"), "FF");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Signed decimal")).toHaveValue("-1");
    expect(screen.getByLabelText("Unsigned decimal")).toHaveValue("255");

    await chooseSelectOption(user, "Conversion mode", "Bitwise");
    await chooseSelectOption(user, "Operation", "Left shift");
    expect(screen.queryByLabelText("Right operand")).toBeNull();
    expect(screen.getByLabelText("Shift amount")).toBeVisible();
    await user.clear(screen.getByLabelText("Left operand"));
    await user.type(screen.getByLabelText("Left operand"), "81");
    await user.type(screen.getByLabelText("Shift amount"), "1");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Hexadecimal")).toHaveValue("02");

    await chooseSelectOption(user, "Operation", "Logical right shift");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Hexadecimal")).toHaveValue("40");

    await chooseSelectOption(user, "Operation", "Arithmetic right shift");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Hexadecimal")).toHaveValue("C0");
    expect(screen.getByLabelText("Signed decimal")).toHaveValue("-64");
  });

  it("encodes IEEE-754 special values and decodes hexadecimal patterns", async () => {
    const user = userEvent.setup();
    render(<NumberBaseConverterWorkbench locale="en" />);

    await chooseSelectOption(user, "Conversion mode", "IEEE-754");
    await user.type(screen.getByLabelText("Represented value"), "NaN");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Classification")).toHaveValue("nan");
    expect(screen.getByLabelText("Hexadecimal")).toHaveValue(
      "7FF8000000000000",
    );

    await chooseSelectOption(user, "Direction", "Decode bit pattern");
    await chooseSelectOption(user, "Floating-point format", "binary32");
    await user.clear(screen.getByLabelText("Hexadecimal bit pattern"));
    await user.type(
      screen.getByLabelText("Hexadecimal bit pattern"),
      "3F800000",
    );
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("Represented value")).toHaveValue("1");
    expect(screen.getByLabelText("Exponent bits")).toHaveValue("01111111");

    await user.clear(screen.getByLabelText("Hexadecimal bit pattern"));
    await user.type(screen.getByLabelText("Hexadecimal bit pattern"), "XYZ");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "must contain exactly 8 hexadecimal digits",
    );
  });

  it("localizes limits and validates safe presets without storing inputs", async () => {
    const user = userEvent.setup();
    render(<NumberBaseConverterWorkbench locale="zh" />);

    expect(hooks.presetAdapter?.capture()).toEqual({
      mode: "integer",
      inputRadix: 10,
      outputRadices: "2, 8, 10, 16",
      bitWidth: 32,
      operation: "and",
      ieeeDirection: "encode",
      ieeeFormat: "binary64",
    });
    expect(
      hooks.presetAdapter?.apply({
        mode: "integer",
        inputRadix: 1,
        outputRadices: "10",
        bitWidth: 32,
        operation: "and",
        ieeeDirection: "encode",
        ieeeFormat: "binary64",
      }),
    ).toBe(false);

    fireEvent.change(screen.getByLabelText("输入值"), {
      target: { value: "1".repeat(maximumIntegerBitLength + 1) },
    });
    await user.click(screen.getByRole("button", { name: "转换" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      `整数最多为 ${maximumIntegerBitLength} 位`,
    );

    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          mode: "bitwise",
          inputRadix: 16,
          outputRadices: "2, 8, 10, 16",
          bitWidth: 8,
          operation: "xor",
          ieeeDirection: "encode",
          ieeeFormat: "binary64",
        }),
      ).toBe(true);
    });
    expect(screen.getByLabelText("转换模式")).toHaveTextContent("位运算");
    expect(screen.getByLabelText("运算")).toHaveTextContent("XOR");
    expect(screen.queryByLabelText("十进制")).toBeNull();
  });

  it("restores complete history, clears content, and publishes workspace output", async () => {
    const user = userEvent.setup();
    render(<NumberBaseConverterWorkbench locale="en" />);

    expect(hooks.historyAdapter?.hasContent()).toBe(false);
    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "number-base-converter",
        state: {
          settings: {
            mode: "bitwise",
            inputRadix: 16,
            outputRadices: "2, 8, 10, 16",
            bitWidth: 8,
            operation: "xor",
            ieeeDirection: "encode",
            ieeeFormat: "binary64",
          },
          input: "AA",
          right: "CC",
          shiftAmount: "",
        },
      });
    });

    expect(screen.getByLabelText("Left operand")).toHaveValue("AA");
    expect(screen.getByLabelText("Right operand")).toHaveValue("CC");
    expect(screen.getByLabelText("Hexadecimal")).toHaveValue("66");
    await waitFor(() => expect(hooks.output).toContain("Hexadecimal: 66"));
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    fireEvent.change(screen.getByLabelText("Left operand"), {
      target: { value: "AA" },
    });
    expect(screen.getByLabelText("Hexadecimal")).toHaveValue("66");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Left operand")).toHaveValue("");
    expect(screen.getByLabelText("Right operand")).toHaveValue("");
    expect(screen.queryByLabelText("Hexadecimal")).toBeNull();
  });

  it("copies individual values and reports and downloads the stable report", async () => {
    const user = userEvent.setup();
    let downloadName = "";
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:number-base");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<NumberBaseConverterWorkbench locale="en" />);

    await user.type(screen.getByLabelText("Input value"), "42");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    await user.click(screen.getByRole("button", { name: "Copy Base 16" }));
    expect(await navigator.clipboard.readText()).toBe("2A");

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(await navigator.clipboard.readText()).toContain("Decimal: 42");

    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("number-base-converter-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
