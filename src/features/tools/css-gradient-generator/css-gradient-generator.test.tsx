import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
import { CssGradientGenerator } from "./css-gradient-generator";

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

describe("CssGradientGenerator", () => {
  it("generates the default preview and publishes JSON", async () => {
    const user = userEvent.setup();
    render(<CssGradientGenerator locale="en" />);

    expect(await readSelectOptions(user, "Gradient type")).toEqual([
      "Linear",
      "Radial",
    ]);
    await user.click(screen.getByRole("button", { name: "Generate gradient" }));

    expect(screen.getByTestId("gradient-preview")).toHaveStyle({
      backgroundImage:
        "linear-gradient(135deg, #336699 0%, #8B5CF6CC 50%, #FFCC00 100%)",
    });
    expect(screen.getByTestId("normalized-stops").children).toHaveLength(3);
    expect(JSON.parse(hooks.output)).toMatchObject({
      version: 1,
      kind: "linear",
      geometry: { kind: "linear", angle: 135 },
    });
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "linear",
        detail: "linear · 3 stops",
        snapshot: expect.objectContaining({
          kind: "css-gradient-generator",
        }),
      }),
    );
  });

  it("switches to a positioned radial gradient and edits stops", async () => {
    const user = userEvent.setup();
    render(<CssGradientGenerator locale="en" />);

    await chooseSelectOption(user, "Gradient type", "Radial");
    await chooseSelectOption(user, "Radial shape", "Ellipse");
    await chooseSelectOption(user, "Radial position", "Top right");
    await user.click(screen.getByRole("button", { name: "Add stop" }));
    expect(screen.getAllByRole("group")).toHaveLength(4);
    await user.clear(screen.getByLabelText("Stop 4 Position (%)"));
    await user.type(screen.getByLabelText("Stop 4 Position (%)"), "50");
    await user.click(screen.getByRole("button", { name: "Generate gradient" }));

    expect(
      (screen.getByLabelText("CSS gradient") as HTMLTextAreaElement).value,
    ).toContain("radial-gradient(ellipse at top right");
    expect(screen.getAllByText(/Source stop/u)).toHaveLength(4);

    await user.click(screen.getByRole("button", { name: "Remove stop 4" }));
    expect(screen.getAllByRole("group")).toHaveLength(3);
    expect(screen.queryByTestId("gradient-preview")).not.toBeInTheDocument();
  });

  it("localizes angle, color, and position validation", async () => {
    const user = userEvent.setup();
    render(<CssGradientGenerator locale="zh" />);

    await user.clear(screen.getByLabelText("角度（0–360°）"));
    await user.type(screen.getByLabelText("角度（0–360°）"), "361");
    await user.click(screen.getByRole("button", { name: "生成渐变" }));
    expect(screen.getByRole("alert")).toHaveTextContent("0 到 360");

    await user.clear(screen.getByLabelText("角度（0–360°）"));
    await user.type(screen.getByLabelText("角度（0–360°）"), "90");
    await user.clear(screen.getByLabelText("色标 1 HEX 颜色"));
    await user.type(screen.getByLabelText("色标 1 HEX 颜色"), "#12");
    await user.click(screen.getByRole("button", { name: "生成渐变" }));
    expect(screen.getByRole("alert")).toHaveTextContent("#RGBA");

    await user.clear(screen.getByLabelText("色标 1 HEX 颜色"));
    await user.type(screen.getByLabelText("色标 1 HEX 颜色"), "#000");
    await user.clear(screen.getByLabelText("色标 1 位置（%）"));
    await user.type(screen.getByLabelText("色标 1 位置（%）"), "-1");
    await user.click(screen.getByRole("button", { name: "生成渐变" }));
    expect(screen.getByRole("alert")).toHaveTextContent("0 到 100");
  });

  it("accepts workspace input and restores a radial history snapshot", async () => {
    const user = userEvent.setup();
    render(<CssGradientGenerator locale="en" />);

    act(() => hooks.workspaceApply?.("#00FF00"));
    expect(screen.getByLabelText("Stop 1 HEX color")).toHaveValue("#00FF00");
    await user.click(screen.getByRole("button", { name: "Generate gradient" }));
    expect(JSON.parse(hooks.output).stops[0].color).toBe("#00FF00");

    act(() =>
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "css-gradient-generator",
        state: {
          kind: "radial",
          shape: "circle",
          position: "bottom-left",
          stops: [
            { color: "#000000", position: "0" },
            { color: "#FFFFFF", position: "100" },
          ],
        },
      }),
    );
    expect(screen.getByLabelText("Gradient type")).toHaveTextContent("Radial");
    expect(screen.getByLabelText("Radial position")).toHaveTextContent(
      "Bottom left",
    );
    expect(
      (screen.getByLabelText("CSS gradient") as HTMLTextAreaElement).value,
    ).toContain("circle at bottom left");
  });

  it("copies and downloads exports, runs the shortcut, then clears", async () => {
    const user = userEvent.setup();
    render(<CssGradientGenerator locale="en" />);

    fireEvent.keyDown(screen.getByLabelText("Angle (0–360°)"), {
      key: "Enter",
      ctrlKey: true,
    });
    expect(screen.getByTestId("gradient-preview")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Copy CSS" }));
    await user.click(screen.getByRole("button", { name: "Copy JSON" }));
    await user.click(screen.getByRole("button", { name: "Download CSS" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));

    expect(hooks.copyText).toHaveBeenCalledTimes(2);
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining(".gradient-preview"),
      "css-gradient.css",
    );
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('"kind": "linear"'),
      "css-gradient.json",
    );

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Stop 1 HEX color")).toHaveValue("");
    expect(screen.queryByTestId("gradient-preview")).not.toBeInTheDocument();
    expect(hooks.historyAdapter?.hasContent()).toBe(false);
  });
});
