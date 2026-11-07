import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { GitignoreGenerator } from "./gitignore-generator";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as ToolPresetAdapter | null,
  output: "",
  recordSuccess: vi.fn(async () => undefined),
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
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
      useToolPresetAdapter: (adapter: ToolPresetAdapter) => {
        hooks.presetAdapter = adapter;
      },
    };
  },
);
vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    ariaLabelledBy,
    historyControls,
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
    historyControls?: { label: string };
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      aria-labelledby={ariaLabelledBy}
      data-history-controls={historyControls?.label}
    />
  ),
}));

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  vi.restoreAllMocks();
});

describe("GitignoreGenerator", () => {
  it("loads a sample, generates, copies, and downloads the fixed file", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:gitignore");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<GitignoreGenerator locale="en" />);
    expect(screen.getByLabelText("Custom patterns")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate .gitignore" }),
    );
    expect(screen.getByTestId("gitignore-output")).toHaveTextContent(
      "node_modules/",
    );
    expect(screen.getByTestId("gitignore-output")).toHaveTextContent(
      "local-data/",
    );
    expect(hooks.output).toContain("*.pem");
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("node_modules/"),
    );
    await user.click(
      screen.getByRole("button", { name: "Download .gitignore" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      ".gitignore",
    );
  });

  it("localizes errors and resets configuration", async () => {
    const user = userEvent.setup();
    render(<GitignoreGenerator locale="zh" />);
    await user.click(screen.getByLabelText("Node.js"));
    await user.click(screen.getByRole("button", { name: "生成 .gitignore" }));
    expect(screen.getByRole("alert")).toHaveTextContent("至少选择");
    await user.type(screen.getByLabelText("自定义规则"), "dist/");
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("button", { name: "重置" }));
    expect(screen.getByLabelText("Node.js")).toBeChecked();
    expect(screen.getByLabelText("自定义规则")).toHaveValue("");
  });

  it("records restorable text while safe presets exclude custom patterns", async () => {
    const user = userEvent.setup();
    render(<GitignoreGenerator locale="en" />);
    await user.type(screen.getByLabelText("Custom patterns"), "private-name/");
    await user.click(
      screen.getByRole("button", { name: "Generate .gitignore" }),
    );
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0] as {
      snapshot: ToolHistorySnapshot;
    };
    expect(JSON.stringify(event.snapshot)).toContain("private-name/");
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("customPatterns");
    await user.clear(screen.getByLabelText("Custom patterns"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Custom patterns")).toHaveValue(
      "private-name/",
    );
    expect(hooks.output).toContain("private-name/");
  });
});
