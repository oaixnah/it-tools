import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as ToolPresetAdapter | null,
  output: "",
  recordSuccess: vi.fn(async () => undefined),
  copyText: vi.fn(async (_text: string) => undefined),
  downloadText: vi.fn(),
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
vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));
vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    ariaLabelledBy,
    historyControls,
    ariaInvalid,
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
    historyControls?: { label: string };
    ariaInvalid?: boolean;
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      aria-labelledby={ariaLabelledBy}
      aria-invalid={ariaInvalid}
      data-history-controls={historyControls?.label}
    />
  ),
}));

import { CommitMessageBuilder } from "./commit-message-builder";

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
});

describe("CommitMessageBuilder", () => {
  it("loads the sample, self-validates, copies, and downloads the fixed file", async () => {
    const user = userEvent.setup();
    render(<CommitMessageBuilder locale="en" />);
    expect(screen.getByLabelText("Body (optional)")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Short description")).not.toHaveAttribute(
      "data-history-controls",
    );
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Build commit message" }),
    );
    const result = screen.getByTestId("commit-message-result");
    expect(result).toHaveTextContent("Verified by the shared parser");
    expect(result).toHaveTextContent("feat(parser)!");
    expect(hooks.output).toContain("BREAKING CHANGE:");
    await user.click(screen.getByRole("button", { name: "Copy message" }));
    await waitFor(() => expect(hooks.copyText).toHaveBeenCalledOnce());
    await user.click(screen.getByRole("button", { name: "Download message" }));
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining("Refs: #42"),
      "commit-message.txt",
      "text/plain;charset=utf-8",
    );
  });

  it("shows localized field errors and resets structured rows", async () => {
    const user = userEvent.setup();
    render(<CommitMessageBuilder locale="zh" />);
    await user.type(screen.getByLabelText("简短描述"), "bad.");
    await user.click(screen.getByRole("button", { name: "添加 Footer" }));
    await user.click(screen.getByRole("button", { name: "生成提交消息" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Footer");
    await user.click(screen.getByRole("button", { name: "重置" }));
    expect(screen.queryByLabelText("Token 1")).not.toBeInTheDocument();
  });

  it("keeps user text in explicit history but out of safe presets", async () => {
    const user = userEvent.setup();
    render(<CommitMessageBuilder locale="en" />);
    const description = "preserve private local behavior";
    await user.type(screen.getByLabelText("Short description"), description);
    await user.type(screen.getByLabelText("Scope (optional)"), "private");
    await user.click(
      screen.getByRole("button", { name: "Build commit message" }),
    );
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0] as {
      snapshot: ToolHistorySnapshot;
    };
    expect(JSON.stringify(event.snapshot)).toContain(description);
    const preset = JSON.stringify(hooks.presetAdapter?.capture());
    expect(preset).not.toContain(description);
    expect(preset).not.toContain("private");
    await user.clear(screen.getByLabelText("Short description"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Short description")).toHaveValue(description);
    expect(hooks.output).toContain("feat(private):");
  });
});
