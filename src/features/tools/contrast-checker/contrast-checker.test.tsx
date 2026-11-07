import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { ContrastChecker } from "./contrast-checker";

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

describe("ContrastChecker", () => {
  it("checks WCAG levels and publishes deterministic output", async () => {
    const user = userEvent.setup();
    render(<ContrastChecker locale="en" />);

    await user.clear(screen.getByLabelText("Foreground HEX"));
    await user.type(screen.getByLabelText("Foreground HEX"), "#000000");
    await user.click(screen.getByRole("button", { name: "Check contrast" }));

    expect(screen.getByTestId("contrast-ratio")).toHaveTextContent("21:1");
    expect(screen.getByTestId("contrast-preview")).toHaveStyle({
      backgroundColor: "rgb(255, 255, 255)",
      color: "rgb(0, 0, 0)",
    });
    expect(
      within(screen.getByText("Normal text").parentElement!).getAllByText(
        "Pass",
      ),
    ).toHaveLength(2);
    expect(JSON.parse(hooks.output)).toMatchObject({
      contrastRatio: 21,
      normalText: { aa: true, aaa: true },
    });
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "check",
        detail: "21:1",
        snapshot: expect.objectContaining({ kind: "contrast-checker" }),
      }),
    );
  });

  it("localizes invalid background alpha and clears stale output", async () => {
    const user = userEvent.setup();
    render(<ContrastChecker locale="zh" />);

    await user.clear(screen.getByLabelText("背景 HEX（不透明）"));
    await user.type(screen.getByLabelText("背景 HEX（不透明）"), "#FFFFFF80");
    await user.click(screen.getByRole("button", { name: "检查对比度" }));
    expect(screen.getByRole("alert")).toHaveTextContent("背景必须");
    expect(screen.queryByTestId("contrast-ratio")).not.toBeInTheDocument();
  });

  it("swaps colors, accepts workspace input, and restores history", async () => {
    const user = userEvent.setup();
    render(<ContrastChecker locale="en" />);

    act(() => hooks.workspaceApply?.("#00000080"));
    expect(screen.getByLabelText("Foreground HEX")).toHaveValue("#00000080");
    await user.click(screen.getByRole("button", { name: "Swap colors" }));
    expect(screen.getByLabelText("Foreground HEX")).toHaveValue("#FFFFFF");
    expect(screen.getByLabelText("Background HEX (opaque)")).toHaveValue(
      "#000000",
    );
    expect(screen.getByLabelText("Foreground Alpha (0–1)")).toHaveValue("1");

    act(() =>
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "contrast-checker",
        state: {
          foreground: "#000000",
          foregroundAlpha: "1",
          background: "#FFFFFF",
        },
      }),
    );
    expect(screen.getByTestId("contrast-ratio")).toHaveTextContent("21:1");
  });

  it("copies, downloads, and clears the JSON report", async () => {
    const user = userEvent.setup();
    render(<ContrastChecker locale="en" />);
    await user.click(screen.getByRole("button", { name: "Check contrast" }));

    await user.click(screen.getByRole("button", { name: "Copy JSON" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));
    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.stringContaining('"contrastRatio"'),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining('"contrastRatio"'),
      "contrast-report.json",
    );

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Foreground HEX")).toHaveValue("");
    expect(screen.queryByLabelText("JSON report")).not.toBeInTheDocument();
  });
});
