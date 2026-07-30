import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
import { ColorConverter } from "./color-converter";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  workspaceApply: null as null | ((value: string) => void),
  output: "",
  recordSuccess: vi.fn(async () => undefined),
  copyText: vi.fn(async () => undefined),
  downloadText: vi.fn(),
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

vi.mock("@/components/layout/tool-workspace-provider", () => ({
  useToolTextOutput: (value: string) => {
    hooks.output = value;
  },
  useToolWorkspaceTextField: (field: {
    readOnly: boolean;
    apply: (value: string) => void;
  }) => {
    if (!field.readOnly) hooks.workspaceApply = field.apply;
  },
}));

vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.workspaceApply = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
});

describe("ColorConverter", () => {
  it("converts the default color and publishes deterministic output", async () => {
    const user = userEvent.setup();
    render(<ColorConverter locale="en" />);

    expect(await readSelectOptions(user, "Input color model")).toEqual([
      "HEX",
      "RGB",
      "HSL",
      "HSV",
      "CMYK",
      "OKLCH",
    ]);
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(screen.getByLabelText("HEX Conversion result")).toHaveValue(
      "#336699",
    );
    expect(screen.getByLabelText("RGB Conversion result")).toHaveValue(
      "rgb(51 102 153 / 1)",
    );
    expect(screen.getByTestId("color-preview")).toHaveStyle({
      backgroundColor: "rgb(51 102 153)",
    });
    expect(JSON.parse(hooks.output)).toMatchObject({
      inputModel: "hex",
      hex: "#336699",
      alpha: 1,
    });
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "hex",
        detail: "#336699",
        snapshot: expect.objectContaining({ kind: "color-converter" }),
      }),
    );
  });

  it("prefills a selected model from the last result and preserves alpha", async () => {
    const user = userEvent.setup();
    render(<ColorConverter locale="en" />);

    await user.clear(screen.getByLabelText("Alpha (0–1)"));
    await user.type(screen.getByLabelText("Alpha (0–1)"), "0.5");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("HEX Conversion result")).toHaveValue(
      "#33669980",
    );

    await chooseSelectOption(user, "Input color model", "RGB");
    expect(screen.getByLabelText("R (0–255)")).toHaveValue("51");
    expect(screen.getByLabelText("G (0–255)")).toHaveValue("102");
    expect(screen.getByLabelText("B (0–255)")).toHaveValue("153");
    expect(screen.getByLabelText("Alpha (0–1)")).toHaveValue("0.5");
    expect(
      screen.queryByLabelText("HEX Conversion result"),
    ).not.toBeInTheDocument();
  });

  it("localizes range errors and blocks out-of-gamut OKLCH", async () => {
    const user = userEvent.setup();
    render(<ColorConverter locale="zh" />);

    await chooseSelectOption(user, "输入颜色模型", "OKLCH");
    await user.clear(screen.getByLabelText("L (0–1)"));
    await user.type(screen.getByLabelText("L (0–1)"), "0.7");
    await user.clear(screen.getByLabelText("C（≥ 0）"));
    await user.type(screen.getByLabelText("C（≥ 0）"), "0.5");
    await user.clear(screen.getByLabelText("H（0–360°）"));
    await user.type(screen.getByLabelText("H（0–360°）"), "30");
    await user.click(screen.getByRole("button", { name: "转换" }));

    expect(screen.getByRole("alert")).toHaveTextContent("超出 sRGB 色域");
    expect(screen.queryByText("颜色预览")).not.toBeInTheDocument();
  });

  it("accepts workspace HEX input and restores a history snapshot", async () => {
    const user = userEvent.setup();
    render(<ColorConverter locale="en" />);

    act(() => hooks.workspaceApply?.("#FF000080"));
    expect(screen.getByLabelText("HEX")).toHaveValue("#FF000080");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    expect(screen.getByLabelText("HEX Conversion result")).toHaveValue(
      "#FF000080",
    );

    act(() =>
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "color-converter",
        state: {
          model: "hsl",
          h: "120",
          s: "100",
          l: "50",
          alpha: "1",
        },
      }),
    );
    expect(screen.getByLabelText("Input color model")).toHaveTextContent("HSL");
    expect(screen.getByLabelText("HEX Conversion result")).toHaveValue(
      "#00FF00",
    );
  });

  it("copies and downloads both export formats and clears stale output", async () => {
    const user = userEvent.setup();
    render(<ColorConverter locale="en" />);
    await user.click(screen.getByRole("button", { name: "Convert" }));

    await user.click(screen.getByRole("button", { name: "Copy CSS" }));
    await user.click(screen.getByRole("button", { name: "Copy JSON" }));
    await user.click(screen.getByRole("button", { name: "Download CSS" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));
    expect(hooks.copyText).toHaveBeenCalledTimes(2);
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("--color-hex: #336699"),
      "color-conversion.css",
    );
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('"hex": "#336699"'),
      "color-conversion.json",
    );

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("HEX")).toHaveValue("");
    expect(
      screen.queryByLabelText("HEX Conversion result"),
    ).not.toBeInTheDocument();
  });
});
