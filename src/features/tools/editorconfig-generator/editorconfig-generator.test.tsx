import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { EditorConfigGenerator } from "./editorconfig-generator";

const hooks = vi.hoisted(() => ({
  history: null as null | { restore: (snapshot: ToolHistorySnapshot) => void },
  preset: null as ToolPresetAdapter | null,
  output: "",
  record: vi.fn(async () => undefined),
}));
vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: hooks.record,
    registerRestore: (adapter: typeof hooks.history) => {
      hooks.history = adapter;
      return () => {
        hooks.history = null;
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
        hooks.preset = adapter;
      },
    };
  },
);
beforeEach(() => {
  hooks.history = null;
  hooks.preset = null;
  hooks.output = "";
  hooks.record.mockClear();
  vi.restoreAllMocks();
});

describe("EditorConfigGenerator", () => {
  it("generates configured sections and resets", async () => {
    const user = userEvent.setup();
    render(<EditorConfigGenerator locale="en" />);
    await user.click(screen.getByLabelText("Indent style"));
    await user.click(screen.getByRole("option", { name: "tab" }));
    await user.click(screen.getByLabelText("Python"));
    await user.click(
      screen.getByRole("button", { name: "Generate .editorconfig" }),
    );
    expect(screen.getByTestId("editorconfig-output")).toHaveTextContent(
      "tab_width = 2",
    );
    expect(screen.getByTestId("editorconfig-output")).toHaveTextContent(
      "[*.py]",
    );
    expect(hooks.output).toContain("root = true");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByLabelText("Indent style")).toHaveTextContent("space");
  });

  it("records and restores a safe structured preset", async () => {
    const user = userEvent.setup();
    render(<EditorConfigGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate .editorconfig" }),
    );
    const event = hooks.record.mock.calls[0]![0] as {
      snapshot: ToolHistorySnapshot;
    };
    expect(hooks.preset?.capture()).toMatchObject({
      indentSize: 4,
      overrides: expect.arrayContaining(["go"]),
    });
    await user.click(screen.getByLabelText("Indent size"));
    await user.click(screen.getByRole("option", { name: "8" }));
    act(() => hooks.history?.restore(event.snapshot));
    expect(screen.getByLabelText("Indent size")).toHaveTextContent("4");
    expect(hooks.output).toContain("[*.go]");
  });

  it("copies and downloads using the hidden-file contract", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:editorconfig");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<EditorConfigGenerator locale="zh" />);
    await user.click(
      screen.getByRole("button", { name: "生成 .editorconfig" }),
    );
    await user.click(screen.getByRole("button", { name: "复制" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("charset = utf-8"),
    );
    await user.click(
      screen.getByRole("button", { name: "下载 .editorconfig" }),
    );
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      ".editorconfig",
    );
  });
});
